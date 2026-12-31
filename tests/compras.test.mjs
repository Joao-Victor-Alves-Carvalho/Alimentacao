import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FATOR_CRU, SECOES, LIMITE_HISTORICO, normalizarNome, nomeCompra, acharAlimento, textoQtd, itemDeAlimento, normalizarCompras,
  comprasPadrao, adicionarItem, adicionarVarios, editarItem, marcarItem, removerItem, concluirCompra, reutilizar, apagarHistorico, porSecao,
} from '../js/compras.js';

const alimentos = JSON.parse(readFileSync(new URL('../data/alimentos.json', import.meta.url))).alimentos;
const al = (id) => alimentos.find((a) => a.id === id);
const add = (c, d, o) => adicionarItem(c, d, alimentos, 1000, o);

test('nomes: acento, plural e jeito de falar acham o mesmo alimento', () => {
  assert.equal(normalizarNome('  Pães de Fôrma '), normalizarNome('pao de forma'));
  assert.equal(nomeCompra(al('frango-peito')), 'Peito de frango');
  assert.equal(acharAlimento('ovos', alimentos)?.id, 'ovo');
  assert.equal(acharAlimento('Frango', alimentos)?.id, 'frango-peito');
  assert.equal(acharAlimento('arroz', alimentos)?.id, 'arroz-branco');
  assert.equal(acharAlimento('detergente', alimentos), null);
  assert.equal(acharAlimento('', alimentos), null);
  // O nome do próprio cadastro sempre volta para ele mesmo.
  for (const a of alimentos) assert.equal(acharAlimento(a.nome, alimentos)?.id, a.id, a.nome);
});

test('fatores de cru só para alimentos que existem, em gramas', () => {
  for (const id of Object.keys(FATOR_CRU)) assert.ok(al(id), id);
  assert.deepEqual(itemDeAlimento(al('arroz-branco'), 1000 / (al('arroz-branco').medida?.gramas ?? 1)).qtd, 400);
  const ovo = itemDeAlimento(al('ovo'), 2.5);
  assert.equal(ovo.qtd, 3, 'compra ovo inteiro');
  assert.equal(ovo.un, 'un');
});

test('item manual: categoria sugerida, quantidade opcional e nome vazio ignorado', () => {
  let c = comprasPadrao();
  c = add(c, { nome: 'Detergente', un: 'un' });
  c = add(c, { nome: 'Banana', qtd: 6, un: 'un' });
  c = add(c, { nome: '   ' });
  assert.deepEqual(c.itens.map((x) => [x.nome, x.cat, x.qtd]), [['Detergente', 'limpeza', null], ['Banana', 'frutas', 6]]);
  assert.deepEqual(porSecao(c.itens).map((s) => s.id), ['frutas', 'limpeza']);
});

test('mesmo produto soma, convertendo unidade; unidades diferentes ficam separadas', () => {
  let c = add(comprasPadrao(), { nome: 'Arroz', qtd: 1, un: 'kg' });
  c = add(c, { nome: 'arroz', qtd: 500, un: 'g' });
  assert.equal(c.itens.length, 1);
  assert.equal(textoQtd(c.itens[0]), '1,5 kg');
  c = add(c, { nome: 'Arroz', qtd: 1, un: 'pacote' });
  assert.equal(c.itens.length, 2);
  // Item já marcado não é mexido: entra outro.
  c = marcarItem(c, c.itens[0].id, true);
  c = add(c, { nome: 'Arroz', qtd: 1, un: 'kg' });
  assert.equal(c.itens.length, 3);
});

test('modo mínimo: passar o plano duas vezes não dobra', () => {
  const itens = [itemDeAlimento(al('ovo'), 14)];
  let c = adicionarVarios(comprasPadrao(), itens, alimentos, 1, { minimo: true });
  c = adicionarVarios(c, itens, alimentos, 2, { minimo: true });
  assert.equal(c.itens[0].qtd, 14);
});

test('editar, remover e lembrar a categoria escolhida', () => {
  let c = add(comprasPadrao(), { nome: 'Coisa', qtd: 1, un: 'un' });
  const id = c.itens[0].id;
  c = editarItem(c, id, { nome: 'Ração', qtd: 2, un: 'kg', cat: 'limpeza' }, alimentos);
  assert.deepEqual({ ...c.itens[0], id: 0 }, { id: 0, nome: 'Ração', qtd: 2, un: 'kg', cat: 'limpeza', ok: false });
  c = marcarItem(c, id, true);
  c = concluirCompra(c, '2026-12-10', 5).compras;
  c = add(c, { nome: 'ração' });
  assert.equal(c.itens[0].cat, 'limpeza');
  assert.equal(removerItem(c, c.itens[0].id).itens.length, 0);
});

test('concluir guarda o que foi pego, deixa o que faltou e pode ser reutilizado', () => {
  let c = add(add(comprasPadrao(), { nome: 'Leite', qtd: 2, un: 'L' }), { nome: 'Sal' });
  assert.equal(concluirCompra(c, '2026-12-10', 5).compras, c, 'sem nada marcado, nada muda');
  c = marcarItem(c, c.itens[0].id, true);
  c = concluirCompra(c, '2026-12-10', 5).compras;
  assert.deepEqual(c.itens.map((x) => x.nome), ['Sal']);
  assert.equal(c.historico.length, 1);
  c = reutilizar(c, c.historico[0].id, alimentos, 6);
  c = reutilizar(c, c.historico[0].id, alimentos, 7);
  assert.deepEqual(c.itens.map((x) => [x.nome, x.qtd, x.ok]), [['Sal', null, false], ['Leite', 2, false]]);
  assert.equal(new Set(c.itens.map((x) => x.id)).size, 2);
  assert.equal(apagarHistorico(c, c.historico[0].id).historico.length, 0);
});

test('histórico tem limite', () => {
  let c = comprasPadrao();
  for (let i = 0; i < LIMITE_HISTORICO + 5; i++) {
    c = add(c, { nome: 'Pão' });
    c = concluirCompra(marcarItem(c, c.itens[0].id, true), '2026-12-10', i).compras;
  }
  assert.equal(c.historico.length, LIMITE_HISTORICO);
});

test('dados estranhos ou de versão antiga viram uma lista válida', () => {
  for (const lixo of [undefined, null, 3, 'x', {}, { itens: 'a', historico: 2 }]) assert.deepEqual(normalizarCompras(lixo), comprasPadrao());
  const c = normalizarCompras({ itens: [null, { nome: '' }, { nome: 'Pão', qtd: -1, un: 'x', cat: 'y' }], historico: [{ data: 'ontem', itens: [{ nome: 'a' }] }] });
  assert.deepEqual(c.itens, [{ id: 'i2', nome: 'Pão', qtd: null, un: 'un', cat: 'outros', ok: false }]);
  assert.equal(c.historico.length, 0);
  assert.equal(new Set(SECOES.map((s) => s.id)).size, SECOES.length);
});
