import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARDAPIOS } from '../js/cardapios.js';
import { somarDia } from '../js/calculos.js';
import {
  FILTROS_PADRAO, montarReceita, biblioteca, itensDaReceita, nutrientesPorPorcao, foraDaConta, refeicaoDaReceita, idRefeicao,
  faltam, sugerida, ingredientesConhecidos, filtrar, etiquetasDe, itensDeCompra, unidadesDe, qtdNoAlimento,
} from '../js/receitas.js';

const alimentos = JSON.parse(readFileSync(new URL('../data/alimentos.json', import.meta.url))).alimentos;
const catalogo = Object.fromEntries(alimentos.map((a) => [a.id, a]));
const panqueca = montarReceita({
  id: 'rec-1', nome: 'Panqueca', tipo: 'cafe', tempo: 15, porcoes: 2, preparo: 'Misture.', etiquetas: 'Doce, rápida, doce',
  ingredientes: [{ nome: 'Ovos', qtd: 4, un: 'medida' }, { nome: 'Aveia em flocos', qtd: 80, un: 'g' }, { nome: 'Canela', qtd: 0, un: 'a gosto' }, { nome: 'Fermento', qtd: 1, un: 'colher de chá' }, { nome: ' ' }],
}, alimentos);

test('receita própria: liga os ingredientes do cardápio e divide pelas porções', () => {
  assert.equal(panqueca.ingredientes.length, 4);
  assert.equal(panqueca.ingredientes[0].alimento, 'ovo');
  assert.deepEqual(panqueca.etiquetas, ['doce', 'rápida']);
  const itens = itensDaReceita(panqueca, catalogo);
  assert.equal(itens.ovo, 2);
  const n = nutrientesPorPorcao(panqueca, catalogo);
  assert.equal(n.kcal, somarDia({ itens }, catalogo).kcal);
  assert.ok(n.kcal > 200);
  assert.deepEqual(foraDaConta(panqueca, catalogo), ['Canela', 'Fermento']);
  assert.deepEqual(refeicaoDaReceita(panqueca, catalogo), { id: 'ref-rec-1', nome: 'Panqueca', itens });
});

test('receita com campos ruins fica válida', () => {
  const r = montarReceita({ id: 1, tipo: 'x', tempo: 'abc', porcoes: 0, ingredientes: 'x' }, alimentos);
  assert.deepEqual(r, { id: '1', nome: 'Receita sem nome', tipo: 'outro', tempo: null, porcoes: 1, rendimento: '', preparo: '', etiquetas: [], ingredientes: [] });
});

test('receitas prontas: tempo estimado e mesmos nutrientes do cardápio original', () => {
  const recs = biblioteca([], catalogo);
  assert.equal(recs.length, CARDAPIOS.length);
  for (const c of CARDAPIOS) {
    const r = recs.find((x) => x.id === `pronto-${c.id}`);
    assert.ok(r.tempo > 0, c.id);
    assert.deepEqual(itensDaReceita(r, catalogo), c.itens, c.id);
    assert.equal(idRefeicao(r), `pronto-${c.id}`, 'mesmo id já salvo nas refeições');
  }
  assert.equal(biblioteca(undefined, {}).length, 0, 'alimento apagado some junto com a receita pronta');
});

test('unidades: gramas, medida caseira e mililitros só para líquidos', () => {
  assert.ok(unidadesDe(catalogo['leite-integral']).includes('ml'));
  assert.ok(!unidadesDe(catalogo['leite-po']).includes('ml'));
  assert.ok(!unidadesDe(catalogo['leite-condensado']).includes('ml'));
  const ovo = catalogo.ovo;
  assert.equal(qtdNoAlimento({ qtd: ovo.medida.gramas, un: 'g' }, ovo), 1);
  // Se a medida do cadastro mudar depois, a receita guarda a original (gm).
  assert.equal(qtdNoAlimento({ qtd: 2, un: 'medida', gm: 50 }, { ...ovo, medida: { ...ovo.medida, gramas: 100 } }), 1);
});

test('sugestões: faltam no máximo 2 e quem falta menos vem primeiro', () => {
  assert.equal(sugerida(panqueca, {}), false);
  const casa = { ovo: true, [panqueca.ingredientes[1].alimento]: true };
  assert.deepEqual(faltam(panqueca, casa).map((x) => x.nome), ['Fermento'], 'a gosto não conta como falta');
  assert.equal(sugerida(panqueca, casa), true);
  const recs = biblioteca([panqueca], catalogo);
  const l = filtrar(recs, { ...FILTROS_PADRAO, tenho: true }, { despensa: casa });
  const f = l.map((r) => faltam(r, casa).length);
  assert.deepEqual(f, [...f].sort((a, b) => a - b));
  assert.ok(ingredientesConhecidos(recs).some((x) => x.chave === 'ovo'));
  assert.ok(!ingredientesConhecidos(recs).some((x) => x.nome === 'Canela'));
});

test('filtros: tempo, poucos ingredientes, minhas, favoritas, etiqueta e busca', () => {
  const recs = biblioteca([panqueca], catalogo);
  const f = (x, extra) => filtrar(recs, { ...FILTROS_PADRAO, ...x }, extra);
  assert.equal(f({}).length, recs.length);
  assert.ok(f({ tempo: 15 }).every((r) => r.tempo <= 15));
  assert.ok(f({ poucos: true }).every((r) => r.ingredientes.length <= 4));
  assert.deepEqual(f({ minhas: true }).map((r) => r.id), ['rec-1']);
  assert.deepEqual(f({ favoritas: true }, { favoritas: { 'pronto-crepioca': true } }).map((r) => r.id), ['pronto-crepioca']);
  assert.deepEqual(f({ etiqueta: 'doce' }).map((r) => r.id), ['rec-1']);
  assert.ok(f({ busca: 'PANQUÉCA' }).length >= 1);
  assert.ok(etiquetasDe(recs).includes('marmita'));
});

test('para a lista de compras: por porção, só o que falta, sem temperos a gosto', () => {
  const todos = itensDeCompra(panqueca, 4, catalogo);
  assert.deepEqual(todos.map((x) => x.nome).includes('Canela'), false);
  assert.equal(todos.find((x) => x.alimento === 'ovo').qtd, 8);
  assert.equal(todos.find((x) => x.nome === 'Fermento').qtd, null, 'colher de chá não é quantidade de mercado');
  assert.deepEqual(itensDeCompra(panqueca, 2, catalogo, { ovo: true }).some((x) => x.alimento === 'ovo'), false);
});
