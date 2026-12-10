import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  planoPadrao, normalizarPlano, alternarRefeicao, copiarParaTodos, limparApagadas, somarItens,
  nutrientesDoDia, custo, custoDoDia, listaCompras, textoCompra, precoPorUnidade,
} from '../js/plano.js';

const zeros = () => ({ kcal: 0, prot: 0, carb: 0, gord: 0 });
const cat = {
  ovo: { id: 'ovo', nome: 'Ovo cozido', categoria: 'ovos-laticinios', medida: { nome: 'unid.', plural: 'unid.', gramas: 50 }, n: { ...zeros(), kcal: 146, prot: 13.3 } },
  aveia: { id: 'aveia', nome: 'Aveia em flocos', categoria: 'graos', medida: { nome: 'colher', plural: 'colheres', gramas: 15 }, n: { ...zeros(), kcal: 394, prot: 13.9 } },
  frango: { id: 'frango', nome: 'Peito de frango grelhado', categoria: 'carnes', medida: null, n: { ...zeros(), kcal: 159, prot: 32 } },
};
const refeicoes = [
  { id: 'cafe', nome: 'Café', itens: { ovo: 3, aveia: 2 } },
  { id: 'jantar', nome: 'Jantar', itens: { frango: 150, ovo: 1 } },
];

test('alternar refeição e copiar o dia para a semana', () => {
  let p = planoPadrao();
  p = alternarRefeicao(p, 1, 'cafe');
  p = alternarRefeicao(p, 1, 'jantar');
  assert.deepEqual(p.dias[1], ['cafe', 'jantar']);
  p = alternarRefeicao(p, 1, 'jantar');
  assert.deepEqual(p.dias[1], ['cafe']);
  p = copiarParaTodos(p, 1);
  for (let d = 0; d < 7; d++) assert.deepEqual(p.dias[d], ['cafe']);
  p.dias[0].push('x'); // cópias independentes
  assert.deepEqual(p.dias[2], ['cafe']);
});

test('refeição apagada sai do plano', () => {
  let p = copiarParaTodos(alternarRefeicao(planoPadrao(), 1, 'cafe'), 1);
  p = limparApagadas(p, [refeicoes[1]]);
  assert.deepEqual(p.dias[3], []);
});

test('nutrientes e custo do dia planejado', () => {
  let p = alternarRefeicao(alternarRefeicao(planoPadrao(), 2, 'cafe'), 2, 'jantar');
  assert.deepEqual(somarItens(refeicoes), { ovo: 4, aveia: 2, frango: 150 });
  const n = nutrientesDoDia(p, refeicoes, 2, cat);
  // 4 ovos (200 g) + 30 g de aveia + 150 g de frango
  assert.equal(Math.round(n.kcal), Math.round(146 * 2 + 394 * 0.3 + 159 * 1.5));
  p = { ...p, precos: { ovo: 0.8, frango: 30 } };
  assert.equal(precoPorUnidade(cat.ovo), true);
  assert.equal(precoPorUnidade(cat.aveia), false);
  assert.equal(custo(cat.ovo, 4, p.precos), 3.2);
  assert.equal(custo(cat.frango, 150, p.precos), 4.5);
  assert.equal(custo(cat.aveia, 2, p.precos), null);
  const c = custoDoDia(p, refeicoes, 2, cat);
  assert.equal(Math.round(c.total * 100), 770);
  assert.equal(c.semPreco, 1);
});

test('lista de compras soma a semana, arredonda unidades e ordena por categoria', () => {
  let p = copiarParaTodos(alternarRefeicao(alternarRefeicao(planoPadrao(), 1, 'cafe'), 1, 'jantar'), 1);
  p = { ...p, comprados: { frango: true }, precos: { aveia: 20 } };
  const l = listaCompras(p, refeicoes, cat, ['carnes', 'ovos-laticinios', 'graos']);
  assert.deepEqual(l.map((x) => x.id), ['frango', 'ovo', 'aveia']);
  const [frango, ovo, aveia] = l;
  assert.equal(ovo.qtd, 28);
  assert.equal(textoCompra(ovo, cat.ovo), '28 unid.');
  assert.equal(frango.gramas, 1050);
  assert.equal(textoCompra(frango, cat.frango), '1,1 kg');
  assert.equal(frango.comprado, true);
  assert.equal(aveia.gramas, 210);
  assert.equal(textoCompra(aveia, cat.aveia), '210 g');
  assert.equal(Math.round(aveia.custo * 100), 420);
  // Unidade fracionada arredonda para cima (meia lata vira 1 lata).
  const meia = listaCompras(alternarRefeicao(planoPadrao(), 1, 'x'), [{ id: 'x', nome: 'X', itens: { ovo: 0.5 } }], cat);
  assert.equal(meia[0].qtd, 1);
});

test('plano salvo antigo ou estragado vira um plano válido', () => {
  const p = normalizarPlano({ dias: { 1: ['cafe', 3], 2: 'x' }, precos: { ovo: '0.9', aveia: -1 } });
  assert.deepEqual(p.dias[1], ['cafe']);
  assert.deepEqual(p.dias[2], []);
  assert.deepEqual(p.precos, { ovo: 0.9 });
  assert.deepEqual(normalizarPlano(undefined), planoPadrao());
});
