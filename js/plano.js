// Plano da semana e lista de compras: lógica pura (sem DOM).
// O plano usa as refeições salvas (est.refeicoes: { id, nome, itens: { alimentoId: qtd } },
// com a quantidade na medida caseira do alimento ou em gramas).
import { gramasDe, somarDia } from './calculos.js';

// Ordem da semana na tela (segunda primeiro). Os números são os de Date.getDay().
export const SEMANA = [
  { d: 1, curto: 'Seg', nome: 'Segunda' }, { d: 2, curto: 'Ter', nome: 'Terça' },
  { d: 3, curto: 'Qua', nome: 'Quarta' }, { d: 4, curto: 'Qui', nome: 'Quinta' },
  { d: 5, curto: 'Sex', nome: 'Sexta' }, { d: 6, curto: 'Sáb', nome: 'Sábado' },
  { d: 0, curto: 'Dom', nome: 'Domingo' },
];

export function planoPadrao() {
  return {
    dias: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, // ids de refeições por dia da semana
    comprados: {}, // { alimentoId: true } marcados na lista de compras
    precos: {}, // { alimentoId: reais } por kg (ou por unidade, ver precoPorUnidade)
  };
}

export function normalizarPlano(p) {
  const r = planoPadrao();
  for (let d = 0; d < 7; d++) {
    const v = p?.dias?.[d];
    r.dias[d] = Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  }
  if (p?.comprados && typeof p.comprados === 'object') r.comprados = { ...p.comprados };
  if (p?.precos && typeof p.precos === 'object') {
    for (const [id, v] of Object.entries(p.precos)) if (Number(v) > 0) r.precos[id] = Number(v);
  }
  return r;
}

// Liga/desliga uma refeição num dia da semana.
export function alternarRefeicao(plano, dia, refId) {
  const lista = plano.dias[dia] || [];
  const nova = lista.includes(refId) ? lista.filter((x) => x !== refId) : [...lista, refId];
  return { ...plano, dias: { ...plano.dias, [dia]: nova } };
}
// Copia as refeições de um dia para todos os outros.
export function copiarParaTodos(plano, dia) {
  const dias = {};
  for (let d = 0; d < 7; d++) dias[d] = [...(plano.dias[dia] || [])];
  return { ...plano, dias };
}
// Tira do plano refeições que foram apagadas.
export function limparApagadas(plano, refeicoes) {
  const ids = new Set(refeicoes.map((r) => r.id));
  const dias = {};
  for (let d = 0; d < 7; d++) dias[d] = (plano.dias[d] || []).filter((x) => ids.has(x));
  return { ...plano, dias };
}

const refeicoesDoDia = (plano, refeicoes, dia) => (plano.dias[dia] || [])
  .map((id) => refeicoes.find((r) => r.id === id)).filter(Boolean);

// Soma das quantidades (na unidade de cada alimento) de um conjunto de refeições.
export function somarItens(refs) {
  const itens = {};
  for (const r of refs) for (const [id, q] of Object.entries(r.itens || {})) itens[id] = (itens[id] || 0) + (Number(q) || 0);
  return itens;
}

// Nutrientes do dia planejado (kcal, proteína...).
export function nutrientesDoDia(plano, refeicoes, dia, catalogo) {
  return somarDia({ itens: somarItens(refeicoesDoDia(plano, refeicoes, dia)) }, catalogo);
}

// Unidade do preço: por unidade (ovo, lata, cápsula) ou por kg (o resto).
export function precoPorUnidade(alimento) {
  return Boolean(alimento?.medida && /^(unid|lata|cápsula)/.test(alimento.medida.nome));
}
// Custo de uma quantidade (na unidade do alimento). null = sem preço cadastrado.
export function custo(alimento, qtd, precos) {
  const p = Number(precos?.[alimento.id]);
  if (!(p > 0)) return null;
  return precoPorUnidade(alimento) ? qtd * p : (gramasDe(alimento, qtd) / 1000) * p;
}
export function custoDeItens(itens, catalogo, precos) {
  let total = 0, semPreco = 0;
  for (const [id, q] of Object.entries(itens)) {
    const a = catalogo[id];
    if (!a || !(q > 0)) continue;
    const c = custo(a, q, precos);
    if (c === null) semPreco++; else total += c;
  }
  return { total, semPreco };
}
export function custoDoDia(plano, refeicoes, dia, catalogo) {
  return custoDeItens(somarItens(refeicoesDoDia(plano, refeicoes, dia)), catalogo, plano.precos);
}

// Lista de compras da semana: quanto comprar de cada alimento, em ordem de categoria e nome.
// Medida caseira de unidade (ovo, lata...) arredonda para cima; o resto vai em gramas.
export function listaCompras(plano, refeicoes, catalogo, ordemCategorias = []) {
  const refs = [];
  for (let d = 0; d < 7; d++) refs.push(...refeicoesDoDia(plano, refeicoes, d));
  const itens = somarItens(refs);
  const ordem = (c) => { const i = ordemCategorias.indexOf(c); return i < 0 ? 99 : i; };
  return Object.entries(itens)
    .map(([id, qtd]) => ({ a: catalogo[id], qtd }))
    .filter((x) => x.a && x.qtd > 0)
    .map(({ a, qtd }) => {
      const unidade = precoPorUnidade(a);
      const comprar = unidade ? Math.ceil(qtd - 1e-9) : qtd;
      return {
        id: a.id, nome: a.nome, categoria: a.categoria, qtd: comprar, unidade,
        gramas: gramasDe(a, comprar), custo: custo(a, comprar, plano.precos),
        comprado: Boolean(plano.comprados[a.id]),
      };
    })
    .sort((x, y) => ordem(x.categoria) - ordem(y.categoria) || x.nome.localeCompare(y.nome, 'pt-BR'));
}

// Texto da quantidade para comprar: "14 unidades", "1,2 kg", "350 g".
export function textoCompra(item, alimento) {
  if (item.unidade) return `${item.qtd} ${item.qtd === 1 ? alimento.medida.nome : alimento.medida.plural}`;
  const g = Math.ceil(item.gramas / 10) * 10;
  return g >= 1000 ? `${(Math.round(g / 100) / 10).toLocaleString('pt-BR')} kg` : `${g} g`;
}

export function reais(v) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
