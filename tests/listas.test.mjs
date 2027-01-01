// Itens habituais, listas salvas, compras de várias receitas e registro estimado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  comprasPadrao, normalizarCompras, adicionarItem, marcarItem, concluirCompra, ehHabitual, alternarHabitual, usarHabituais,
  salvarLista, usarLista, apagarLista, secaoDe,
} from '../js/compras.js';
import { montarReceita, comprasDasReceitas, informarDespensa, outrosDaDespensa, ingredientesConhecidos, sugerida, registroDeReceita } from '../js/receitas.js';
import { carregar, importar, estadoVazio } from '../js/armazenamento.js';

const alimentos = JSON.parse(readFileSync(new URL('../data/alimentos.json', import.meta.url), 'utf8')).alimentos;
const cat = Object.fromEntries(alimentos.map((a) => [a.id, a]));
const por = (c, nome, qtd, un) => adicionarItem(c, { nome, qtd, un }, alimentos, 1);

test('itens habituais: marcar, usar sem repetir e desmarcar', () => {
  let c = por(por(comprasPadrao(), 'Ovo', 12, 'un'), 'Detergente');
  c = c.itens.reduce((a, x) => alternarHabitual(a, x, 2), c);
  assert.deepEqual(c.habituais.map((x) => [x.nome, x.qtd]), [['Ovo', 12], ['Detergente', null]]);
  assert.equal(usarHabituais(c, alimentos, 3).itens.length, 2, 'o que já está na lista não repete nem soma');
  assert.equal(usarHabituais(c, alimentos, 3).itens[0].qtd, 12);
  const vazia = { ...c, itens: [] };
  assert.deepEqual(usarHabituais(vazia, alimentos, 4).itens.map((x) => [x.nome, x.qtd, x.ok]), [['Ovo', 12, false], ['Detergente', null, false]]);
  assert.equal(usarHabituais(vazia, alimentos, 4, [c.habituais[1].id]).itens.length, 1);
  const sem = alternarHabitual(c, { nome: 'ovos', alimento: 'ovo' }, 5);
  assert.ok(!ehHabitual(sem, c.itens[0]));
  assert.equal(secaoDe(vazia, { nome: 'detergentes' }, alimentos), 'limpeza');
});

test('listas salvas: guardar, usar sem dobrar, substituir pelo nome e apagar', () => {
  let c = marcarItem(por(por(comprasPadrao(), 'Arroz', 1, 'kg'), 'Sabonete', 3), undefined, true);
  c = marcarItem(c, c.itens[0].id, true);
  c = salvarLista(c, '  Mercado do mês ', 10);
  assert.equal(c.listas[0].nome, 'Mercado do mês');
  assert.ok(c.listas[0].itens.every((x) => !x.ok), 'o modelo não guarda o que estava no carrinho');
  let d = { ...c, itens: [] };
  d = usarLista(usarLista(d, c.listas[0].id, alimentos, 11), c.listas[0].id, alimentos, 12);
  assert.deepEqual(d.itens.map((x) => [x.nome, x.qtd, x.un]), [['Arroz', 1, 'kg'], ['Sabonete', 3, 'un']]);
  const e = salvarLista(por(d, 'Café'), 'mercado do mes', 13);
  assert.equal(e.listas.length, 1);
  assert.equal(e.listas[0].itens.length, 3);
  assert.equal(apagarLista(e, e.listas[0].id).listas.length, 0);
  assert.equal(salvarLista(comprasPadrao(), 'x', 1).listas.length, 0, 'lista vazia não vira modelo');
  assert.equal(salvarLista(c, '  ', 1), c);
});

test('concluir compra preserva habituais e listas; dados da v25 (sem eles) abrem', () => {
  let c = por(comprasPadrao(), 'Ovo', 6);
  c = salvarLista(alternarHabitual(c, c.itens[0], 1), 'Semana', 1);
  const { compras } = concluirCompra(marcarItem(c, c.itens[0].id, true), '2026-12-01', 2);
  assert.equal(compras.habituais.length, 1);
  assert.equal(compras.listas.length, 1);
  const v25 = normalizarCompras({ itens: c.itens, historico: compras.historico });
  assert.deepEqual([v25.habituais, v25.listas, v25.itens.length, v25.historico.length], [[], [], 1, 1]);
  assert.deepEqual(normalizarCompras({ ...compras, listas: [{ nome: 'ruim' }, null], habituais: [null, {}] }).listas, []);
});

const omelete = montarReceita({ id: 'rec-1', nome: 'Omelete', porcoes: 2, rendimento: '1 frigideira', ingredientes: [
  { nome: 'Ovo', qtd: 3, un: 'medida' }, { nome: 'Cebola', qtd: 1, un: 'un' }, { nome: 'Sal', un: 'a gosto' }, { nome: 'Curry', qtd: 1, un: 'colher de chá' }] }, alimentos);
const bolo = montarReceita({ id: 'rec-2', nome: 'Bolo', porcoes: 1, ingredientes: [{ nome: 'Ovo', qtd: 1.5, un: 'medida' }, { nome: 'Cebola', qtd: 1, un: 'un' }] }, alimentos);

test('várias receitas: soma antes de arredondar e tira o que já tem em casa', () => {
  const duas = [{ receita: omelete, porcoes: 1 }, { receita: bolo, porcoes: 1 }];
  const { itens, tenho } = comprasDasReceitas(duas, cat, {});
  assert.equal(itens.find((x) => x.alimento === 'ovo').qtd, 3, '1,5 + 1,5 = 3 ovos, não 4');
  assert.deepEqual(tenho, []);
  assert.ok(!itens.some((x) => x.nome === 'Sal'));
  const casa = informarDespensa(informarDespensa({}, 'cebolas', alimentos), 'Ovos', alimentos);
  const r = comprasDasReceitas(duas, cat, casa);
  assert.deepEqual(r.itens.map((x) => x.nome), ['Curry']);
  assert.deepEqual(r.tenho, ['Cebola', 'Ovo']);
});

test('duas meias unidades de ingrediente livre pedem só uma unidade', () => {
  const receita = montarReceita({ id: 'rec-livre', porcoes: 2, ingredientes: [
    { nome: 'Mangostão fictício', qtd: 1, un: 'un' },
  ] }, alimentos);
  const escolhidas = [{ receita, porcoes: 1 }, { receita, porcoes: 1 }];
  assert.deepEqual(comprasDasReceitas(escolhidas, cat, {}).itens, [
    { nome: 'Mangostão fictício', qtd: 1, un: 'un' },
  ]);
});

test('ingrediente informado à mão vale para receitas e guarda o nome digitado', () => {
  const d = informarDespensa(informarDespensa({}, '  Batata yacon ', alimentos), 'Ovo', alimentos);
  assert.ok(d.ovo);
  assert.deepEqual(outrosDaDespensa(d, ingredientesConhecidos([omelete]), cat), [{ chave: 'n:batata yacon', nome: 'Batata yacon' }]);
  assert.ok(!sugerida(omelete, {}), 'sem informar nada, nada é sugerido');
  assert.ok(sugerida(omelete, d));
  assert.deepEqual(informarDespensa({}, '   ', alimentos), {});
});

test('receita guarda rendimento, e as da v25 (sem o campo) seguem válidas', () => {
  assert.equal(omelete.rendimento, '1 frigideira');
  const { rendimento, ...antiga } = omelete;
  assert.equal(montarReceita(antiga, alimentos).rendimento, '');
});

test('registro de receita leva itens, porções e calorias estimadas', () => {
  const reg = registroDeReceita(omelete, cat, 2, 5);
  assert.deepEqual(reg.itens, { ovo: 3 });
  assert.equal(reg.porcoes, 2);
  assert.equal(reg.kcal, Math.round((cat.ovo.n.kcal * cat.ovo.medida.gramas * 3) / 100));
});

test('importar: aceita backup antigo, mantém o que não conhece e recusa arquivo estranho', () => {
  const v1 = importar(JSON.stringify({ versao: 1, dias: { '2026-01-02': { tipo: 'comum', itens: { ovo: 2 } } }, perfil: { peso: 70 }, campoFuturo: 7 }));
  assert.equal(v1.dias['2026-01-02'].itens.ovo, 2);
  assert.equal(v1.perfil.peso, 70);
  assert.equal(v1.perfil.altura, 178, 'perfil incompleto é completado');
  assert.equal(v1.campoFuturo, 7);
  assert.deepEqual(v1.preferidos, []);
  for (const ruim of ['', '{', 'null', '[]', '{"dias":null}', '{"dias":[]}', '{"x":1}']) assert.throws(() => importar(ruim), /não é um backup/, ruim);
  const torto = importar('{"dias":{},"meus":null,"refeicoes":{},"pesos":"x"}');
  assert.deepEqual([torto.meus, torto.refeicoes, torto.pesos], [[], [], []]);
  const cheio = { ...estadoVazio(), dias: { '2026-01-02': { tipo: 'treino', itens: {} } }, preferidos: ['fe'] };
  assert.deepEqual(importar(JSON.stringify(cheio)), cheio, 'ida e volta idêntica');
  assert.deepEqual(carregar({ getItem: () => JSON.stringify(cheio) }), cheio);
});
