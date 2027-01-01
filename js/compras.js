// Lista de compras (módulo opcional): lógica pura, sem DOM.
// Uma lista em andamento, os itens habituais, as listas salvas (modelos para usar
// de novo) e o histórico das compras concluídas. Os itens podem ser digitados à mão
// ou vir das receitas e do plano da semana.
import { CATEGORIAS } from './nutrientes.js';
import { gramasDe } from './calculos.js';
import { precoPorUnidade } from './plano.js';

export const UNIDADES = ['un', 'g', 'kg', 'ml', 'L', 'pacote', 'caixa', 'lata', 'garrafa', 'dúzia'];
export const LIMITE_HISTORICO = 30;
export const LIMITE_LISTAS = 30;
export const LIMITE_HABITUAIS = 100;

// Seções do mercado: as categorias dos alimentos + o que não é alimento do cardápio.
export const SECOES = [
  ...CATEGORIAS.filter((c) => c.id !== 'outros'),
  { id: 'temperos', nome: 'Temperos e mercearia' },
  { id: 'bebidas', nome: 'Bebidas' },
  { id: 'limpeza', nome: 'Limpeza' },
  { id: 'higiene', nome: 'Higiene' },
  { id: 'outros', nome: 'Outros' },
];

// ---------- nomes ----------
const singular = (t) => (t.length < 4 ? t : t.replace(/(oes|aes)$/, 'ao').replace(/ns$/, 'm').replace(/s$/, ''));
export function normalizarNome(nome) {
  return String(nome ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(singular).join(' ');
}
// Nome de mercado: "Peito de frango grelhado" → "Peito de frango".
export function nomeCompra(alimento) {
  return alimento.nome.replace(/\s*\([^)]*\)/g, '').replace(/\s+(cozid[oa]|grelhad[oa]|cru|crua)(?=\s|$)/gi, '').trim();
}
// Jeitos comuns de falar que não são o começo do nome cadastrado.
const APELIDOS = {
  batata: 'batata-inglesa', frango: 'frango-peito', 'carne moida': 'patinho-moido', patinho: 'patinho-moido',
  leite: 'leite-integral', arroz: 'arroz-branco', feijao: 'feijao-carioca', queijo: 'queijo-minas', iogurte: 'iogurte-natural',
  atum: 'atum-lata', sardinha: 'sardinha-lata', tapioca: 'goma-tapioca', repolho: 'repolho-verde',
  pao: 'pao-frances', banana: 'banana-prata', whey: 'whey', creatina: 'creatina',
};
// Alimento do cardápio que corresponde a um nome digitado (ou null).
export function acharAlimento(nome, alimentos) {
  const n = normalizarNome(nome);
  if (!n) return null;
  const nomes = alimentos.map((a) => ({ a, completo: normalizarNome(a.nome), mercado: normalizarNome(nomeCompra(a)) }));
  return nomes.find((x) => x.completo === n || x.mercado === n)?.a
    ?? alimentos.find((a) => a.id === APELIDOS[n])
    ?? nomes.find((x) => x.mercado.startsWith(`${n} `))?.a
    ?? null;
}
// Identidade de um produto: o alimento do cardápio ou, sem ele, o nome.
export const chaveProduto = (x) => x.alimento || `n:${normalizarNome(x.nome)}`;

// ---------- quantidades ----------
const BASE = { g: ['peso', 1], kg: ['peso', 1000], ml: ['volume', 1], L: ['volume', 1000], un: ['un', 1], 'dúzia': ['un', 12] };
const base = (un) => BASE[un] ?? [un, 1];

export function textoQtd({ qtd, un }) {
  if (!(qtd > 0)) return '';
  let q = qtd, u = un;
  if (u === 'g' && q >= 1000) { q /= 1000; u = 'kg'; }
  if (u === 'ml' && q >= 1000) { q /= 1000; u = 'L'; }
  const plural = q > 1 && ['pacote', 'caixa', 'lata', 'garrafa', 'dúzia'].includes(u) ? `${u}s` : u;
  return `${(Math.round(q * 100) / 100).toLocaleString('pt-BR')} ${plural}`;
}

// Cozido → cru: quanto comprar para ter 1 g pronto. Estimativas arredondadas de
// rendimento de cozinha (o arroz cresce, a carne encolhe); só servem para a compra,
// nunca para os nutrientes.
export const FATOR_CRU = {
  'arroz-branco': 0.4, 'arroz-integral': 0.4, macarrao: 0.45, 'feijao-carioca': 0.45, 'feijao-preto': 0.45,
  'frango-peito': 1.4, 'patinho-moido': 1.4, tilapia: 1.3, salmao: 1.3,
};
// Quantidade de um alimento (na medida dele) → item de mercado.
export function itemDeAlimento(alimento, qtd) {
  const comum = { nome: nomeCompra(alimento), alimento: alimento.id, cat: alimento.categoria };
  if (precoPorUnidade(alimento)) {
    return { ...comum, qtd: Math.ceil(qtd - 1e-9), un: alimento.medida.nome === 'lata' ? 'lata' : 'un' };
  }
  const g = gramasDe(alimento, qtd) * (FATOR_CRU[alimento.id] ?? 1);
  return { ...comum, qtd: Math.ceil(g / 10 - 1e-9) * 10, un: 'g' };
}

// ---------- estado ----------
export function comprasPadrao() { return { itens: [], historico: [], habituais: [], listas: [] }; }

function normalizarItem(x, i) {
  const nome = String(x?.nome ?? '').trim();
  if (!nome) return null;
  const qtd = Number(x.qtd);
  return {
    id: String(x.id ?? `i${i}`), nome, qtd: qtd > 0 ? qtd : null,
    un: UNIDADES.includes(x.un) ? x.un : 'un',
    cat: SECOES.some((s) => s.id === x.cat) ? x.cat : 'outros',
    ok: Boolean(x.ok), ...(x.alimento ? { alimento: String(x.alimento) } : {}),
  };
}
const normalizarItens = (l) => (Array.isArray(l) ? l.map(normalizarItem).filter(Boolean) : []);
export function normalizarCompras(c) {
  return {
    itens: normalizarItens(c?.itens),
    historico: (Array.isArray(c?.historico) ? c.historico : [])
      .map((h, i) => ({ id: String(h?.id ?? `h${i}`), data: String(h?.data ?? ''), itens: normalizarItens(h?.itens) }))
      .filter((h) => h.itens.length && /^\d{4}-\d{2}-\d{2}$/.test(h.data)),
    habituais: normalizarItens(c?.habituais).map((x) => ({ ...x, ok: false })),
    listas: (Array.isArray(c?.listas) ? c.listas : [])
      .map((l, i) => ({ id: String(l?.id ?? `l${i}`), nome: String(l?.nome ?? '').trim() || 'Lista sem nome', itens: normalizarItens(l?.itens).map((x) => ({ ...x, ok: false })) }))
      .filter((l) => l.itens.length),
  };
}

// ---------- categorias ----------
const PALAVRAS = [
  ['limpeza', /detergente|sabao|amaciante|desinfetante|agua sanitaria|esponja|alcool|papel toalha|saco de lixo|limpador|vassoura|pano/],
  ['higiene', /papel higienico|shampoo|xampu|condicionador|sabonete|pasta de dente|creme dental|escova|desodorante|fio dental|barbear|absorvente|algodao/],
  ['bebidas', /^agua|suco|refrigerante|cerveja|vinho|^cha\b|energetico|agua de coco/],
  ['temperos', /^sal\b|acucar|pimenta|oregano|vinagre|molho|cominho|alho em po|fermento|farinha|cafe|canela|mostarda|ketchup|maionese|caldo|colorau|curry|paprica|cacau|mel\b|adocante/],
  ['carnes', /carne|frango|peixe|porco|bife|alcatra|linguica|costela|camarao|file/],
  ['ovos-laticinios', /queijo|leite|iogurte|manteiga|requeijao|creme de leite|margarina/],
  ['graos', /^pao|torrada|biscoito|bolacha|granola|cuscuz|massa|lasanha/],
  ['leguminosas', /lentilha|grao de bico|ervilha/],
  ['hortalicas', /cebola|alho|pimentao|abobrinha|berinjela|pepino|couve|rucula|coentro|salsa|cebolinha|beterraba|abobora|vagem|milho|limao tempero/],
  ['tuberculos', /mandioca|inhame|macaxeira|aipim|batata/],
  ['frutas', /limao|morango|manga|melancia|melao|abacaxi|abacate|pera|kiwi|fruta|goiaba|maracuja/],
  ['doces', /chocolate|doce|sorvete|bala|bolo/],
];
// 1º o que o João já escolheu para o produto, depois o cardápio, depois palavras comuns.
export function secaoDe(compras, item, alimentos = []) {
  const k = chaveProduto(item);
  const usado = [...compras.itens, ...(compras.habituais ?? []), ...compras.historico.flatMap((h) => h.itens)].find((x) => chaveProduto(x) === k && x.cat !== 'outros');
  if (usado) return usado.cat;
  const al = item.alimento && alimentos.find((a) => a.id === item.alimento);
  if (al && SECOES.some((s) => s.id === al.categoria)) return al.categoria;
  const n = normalizarNome(item.nome);
  return PALAVRAS.find(([, re]) => re.test(n))?.[0] ?? 'outros';
}

// ---------- mudanças ----------
let seq = 0;
const novoId = (agora) => `c${agora.toString(36)}${(seq++).toString(36)}`;

// Junta um item à lista. O mesmo produto (ainda não marcado) soma em vez de repetir.
// minimo = true: garante pelo menos aquela quantidade (o plano da semana pode ser
// passado de novo sem dobrar a compra).
export function adicionarItem(compras, dados, alimentos, agora, { minimo = false } = {}) {
  const nome = String(dados.nome ?? '').trim();
  if (!nome) return compras;
  const alimento = dados.alimento ?? acharAlimento(nome, alimentos)?.id;
  const novo = { nome, qtd: Number(dados.qtd) > 0 ? Number(dados.qtd) : null, un: UNIDADES.includes(dados.un) ? dados.un : 'un', ...(alimento ? { alimento } : {}) };
  const k = chaveProduto(novo);
  const [dim, fator] = base(novo.un);
  const igual = compras.itens.find((x) => !x.ok && chaveProduto(x) === k
    && (x.qtd === null || novo.qtd === null || base(x.un)[0] === dim));
  if (igual) {
    let { qtd, un } = igual;
    if (qtd === null) ({ qtd, un } = novo);
    else if (novo.qtd !== null) {
      const daNova = (novo.qtd * fator) / base(un)[1];
      qtd = Math.round((minimo ? Math.max(qtd, daNova) : qtd + daNova) * 1000) / 1000;
    }
    return { ...compras, itens: compras.itens.map((x) => (x === igual ? { ...x, qtd, un } : x)) };
  }
  const cat = SECOES.some((s) => s.id === dados.cat) && dados.cat !== 'outros' ? dados.cat : secaoDe(compras, novo, alimentos);
  return { ...compras, itens: [...compras.itens, { id: novoId(agora), ...novo, cat, ok: false }] };
}
export function adicionarVarios(compras, itens, alimentos, agora, opcoes) {
  return itens.reduce((c, x) => adicionarItem(c, x, alimentos, agora, opcoes), compras);
}
export function editarItem(compras, id, dados, alimentos = []) {
  return {
    ...compras,
    itens: compras.itens.map((x) => {
      if (x.id !== id) return x;
      const nome = String(dados.nome ?? '').trim() || x.nome;
      const { alimento: antigo, ...resto } = x;
      const alimento = nome === x.nome ? antigo : acharAlimento(nome, alimentos)?.id;
      return {
        ...resto, nome, qtd: Number(dados.qtd) > 0 ? Number(dados.qtd) : null,
        un: UNIDADES.includes(dados.un) ? dados.un : x.un,
        cat: SECOES.some((s) => s.id === dados.cat) ? dados.cat : x.cat, ...(alimento ? { alimento } : {}),
      };
    }),
  };
}
export const marcarItem = (compras, id, ok) => ({ ...compras, itens: compras.itens.map((x) => (x.id === id ? { ...x, ok } : x)) });
export const removerItem = (compras, id) => ({ ...compras, itens: compras.itens.filter((x) => x.id !== id) });

// Conclui a compra: o que foi marcado vai para o histórico; o que faltou continua na lista.
export function concluirCompra(compras, data, agora) {
  const comprados = compras.itens.filter((x) => x.ok);
  if (!comprados.length) return { compras, comprados };
  return {
    comprados,
    compras: {
      ...compras,
      itens: compras.itens.filter((x) => !x.ok),
      historico: [{ id: `h${agora.toString(36)}`, data, itens: comprados.map((x) => ({ ...x, ok: false })) }, ...compras.historico].slice(0, LIMITE_HISTORICO),
    },
  };
}
// Põe de volta na lista os itens de uma compra antiga.
export function reutilizar(compras, histId, alimentos, agora) {
  const h = compras.historico.find((x) => x.id === histId);
  return h ? adicionarVarios(compras, h.itens, alimentos, agora, { minimo: true }) : compras;
}
export const apagarHistorico = (compras, histId) => ({ ...compras, historico: compras.historico.filter((h) => h.id !== histId) });

// ---------- itens habituais ----------
// O que o João costuma comprar. Nada entra na lista sozinho: ele toca no que quer.
const mesmoProduto = (a, b) => chaveProduto(a) === chaveProduto(b);
export const ehHabitual = (compras, item) => (compras.habituais ?? []).some((x) => mesmoProduto(x, item));
export function alternarHabitual(compras, item, agora) {
  const atuais = compras.habituais ?? [];
  if (ehHabitual(compras, item)) return { ...compras, habituais: atuais.filter((x) => !mesmoProduto(x, item)) };
  const { nome, qtd, un, cat, alimento } = item;
  return { ...compras, habituais: [...atuais, { id: novoId(agora), nome, qtd, un, cat, ok: false, ...(alimento ? { alimento } : {}) }].slice(-LIMITE_HABITUAIS) };
}
// Já está na lista em andamento (para mostrar e não repetir)?
export const naLista = (compras, item) => compras.itens.some((x) => !x.ok && mesmoProduto(x, item));
// Sem ids, põe todos os habituais que ainda não estão na lista.
export function usarHabituais(compras, alimentos, agora, ids = null) {
  const itens = (compras.habituais ?? []).filter((x) => (!ids || ids.includes(x.id)) && !naLista(compras, x));
  return adicionarVarios(compras, itens, alimentos, agora);
}

// ---------- listas salvas ----------
// Guarda a lista em andamento como modelo. O mesmo nome substitui o modelo antigo.
export function salvarLista(compras, nome, agora) {
  const titulo = String(nome ?? '').trim().slice(0, 40);
  if (!titulo || !compras.itens.length) return compras;
  const antigas = compras.listas ?? [];
  const igual = antigas.find((l) => normalizarNome(l.nome) === normalizarNome(titulo));
  const nova = { id: igual?.id ?? `l${agora.toString(36)}`, nome: titulo, itens: compras.itens.map((x) => ({ ...x, ok: false })) };
  return { ...compras, listas: igual ? antigas.map((l) => (l === igual ? nova : l)) : [nova, ...antigas].slice(0, LIMITE_LISTAS) };
}
// Usar duas vezes não dobra as quantidades.
export function usarLista(compras, listaId, alimentos, agora) {
  const l = (compras.listas ?? []).find((x) => x.id === listaId);
  return l ? adicionarVarios(compras, l.itens, alimentos, agora, { minimo: true }) : compras;
}
export const apagarLista = (compras, listaId) => ({ ...compras, listas: (compras.listas ?? []).filter((l) => l.id !== listaId) });

export function porSecao(itens) {
  return SECOES.map((s) => ({ ...s, itens: itens.filter((x) => x.cat === s.id) })).filter((s) => s.itens.length);
}
