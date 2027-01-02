// Biblioteca de receitas (módulo opcional): lógica pura, sem DOM.
// Junta as receitas do João (est.receitas) com as prontas (cardapios.js).
// Quantidades dos ingredientes são da receita inteira. "porcoes" é em quantas
// porções ela se divide (entra na conta); "rendimento" é texto livre (ex.: "12
// muffins", "1 forma média") e só informa.
import { TIPOS, CARDAPIOS } from './cardapios.js';
import { somarDia } from './calculos.js';
import { UNIDADES, acharAlimento, chaveProduto, itemDeAlimento, normalizarNome } from './compras.js';

export const TIPOS_RECEITA = [...TIPOS, { id: 'outro', nome: 'Outras receitas' }];
export const POUCOS_INGREDIENTES = 4;

// Unidades de ingrediente que não é do cardápio (não entra nos nutrientes).
export const UNIDADES_LIVRES = ['un', 'g', 'kg', 'ml', 'L', 'colher de sopa', 'colher de chá', 'xícara', 'fatia', 'dente', 'lata', 'pacote', 'pitada', 'a gosto'];
const SEM_QUANTIDADE = ['pitada', 'a gosto'];
const LIQUIDO = /\b(leite|azeite|oleo|iogurte)\b/;
const EM_PO = /\b(em po|condensado)\b/;

// Unidades que o app sabe converter para um alimento do cardápio.
// "medida" é a medida caseira dele (unidade, colher, copo...).
export function unidadesDe(alimento) {
  const n = normalizarNome(alimento.nome);
  return [...(alimento.medida ? ['medida'] : []), 'g', 'kg', ...(LIQUIDO.test(n) && !EM_PO.test(n) ? ['ml', 'L'] : [])];
}
const GRAMAS = { g: 1, kg: 1000, ml: 1, L: 1000 }; // líquidos: 1 ml ≈ 1 g

// Quantidade do ingrediente na unidade em que o app registra o alimento.
export function qtdNoAlimento(ing, alimento) {
  const g = ing.un === 'medida' ? ing.qtd * (ing.gm || alimento.medida?.gramas || 0) : ing.qtd * (GRAMAS[ing.un] || 0);
  return g > 0 ? g / (alimento.medida ? alimento.medida.gramas : 1) : 0;
}

// ---------- receitas ----------
export function lerEtiquetas(texto) {
  const l = (Array.isArray(texto) ? texto : String(texto ?? '').split(',')).map((x) => String(x).trim().toLowerCase()).filter(Boolean);
  return [...new Set(l)].slice(0, 8);
}
// Monta (ou conserta) uma receita. Liga cada ingrediente ao alimento do cardápio, quando existe.
export function montarReceita(d, alimentos) {
  const ingredientes = (Array.isArray(d.ingredientes) ? d.ingredientes : []).map((x) => {
    const nome = String(x?.nome ?? '').trim();
    if (!nome) return null;
    const al = (x.alimento && alimentos.find((a) => a.id === x.alimento)) || acharAlimento(nome, alimentos);
    const qtd = Number(x.qtd) > 0 ? Number(x.qtd) : 0;
    if (al && unidadesDe(al).includes(x.un)) {
      return { nome, alimento: al.id, qtd, un: x.un, ...(x.un === 'medida' ? { gm: al.medida.gramas } : {}) };
    }
    return { nome, qtd, un: UNIDADES_LIVRES.includes(x.un) ? x.un : 'un' };
  }).filter(Boolean);
  return {
    id: String(d.id), nome: String(d.nome ?? '').trim() || 'Receita sem nome',
    tipo: TIPOS_RECEITA.some((t) => t.id === d.tipo) ? d.tipo : 'outro',
    tempo: Number(d.tempo) > 0 ? Math.round(Number(d.tempo)) : null,
    porcoes: Number(d.porcoes) > 0 ? Math.max(1, Math.round(Number(d.porcoes))) : 1,
    rendimento: String(d.rendimento ?? '').trim().slice(0, 40),
    preparo: String(d.preparo ?? '').trim(), etiquetas: lerEtiquetas(d.etiquetas), ingredientes,
  };
}
// Receita pronta no mesmo formato das receitas do João.
export function receitaPronta(c, catalogo) {
  return {
    id: `pronto-${c.id}`, pronta: true, nome: c.nome, tipo: c.tipo, tempo: c.tempo, porcoes: 1, preparo: c.preparo, etiquetas: c.etiquetas ?? [],
    ingredientes: Object.entries(c.itens).map(([id, qtd]) => {
      const a = catalogo[id];
      return { nome: a.nome, alimento: id, qtd, un: a.medida ? 'medida' : 'g', ...(a.medida ? { gm: a.medida.gramas } : {}) };
    }),
  };
}
export function biblioteca(minhas, catalogo) {
  return [...(Array.isArray(minhas) ? minhas : []), ...CARDAPIOS.filter((c) => Object.keys(c.itens).every((id) => catalogo[id])).map((c) => receitaPronta(c, catalogo))];
}

// ---------- registro alimentar ----------
// Itens para registrar no dia (mesmo formato das refeições salvas).
export function itensDaReceita(r, catalogo, porcoes = 1) {
  const itens = {};
  for (const x of r.ingredientes) {
    const a = x.alimento && catalogo[x.alimento];
    const q = a ? (qtdNoAlimento(x, a) * porcoes) / r.porcoes : 0;
    if (q > 0) itens[a.id] = (itens[a.id] || 0) + q;
  }
  for (const id of Object.keys(itens)) {
    const q = Math.round(itens[id] * 100) / 100;
    if (q) itens[id] = q; else delete itens[id];
  }
  return itens;
}
export const nutrientesPorPorcao = (r, catalogo) => somarDia({ itens: itensDaReceita(r, catalogo) }, catalogo);
// Ingredientes que ficam fora da conta de nutrientes.
export const foraDaConta = (r, catalogo) => r.ingredientes.filter((x) => !(x.alimento && catalogo[x.alimento] && x.qtd > 0)).map((x) => x.nome);
export const idRefeicao = (r) => (r.pronta ? r.id : `ref-${r.id}`);
export function refeicaoDaReceita(r, catalogo) {
  return { id: idRefeicao(r), nome: r.nome, itens: itensDaReceita(r, catalogo) };
}

// ---------- o que tenho em casa ----------
const dispensavel = (x) => SEM_QUANTIDADE.includes(x.un) || normalizarNome(x.nome) === 'agua';
export function faltam(r, despensa) {
  return r.ingredientes.filter((x) => !dispensavel(x) && !despensa?.[chaveProduto(x)]);
}
// Ingredientes usados nas receitas, para marcar o que há em casa.
export function ingredientesConhecidos(receitas) {
  const m = new Map();
  for (const r of receitas) for (const x of r.ingredientes) if (!dispensavel(x) && !m.has(chaveProduto(x))) m.set(chaveProduto(x), x.nome);
  return [...m].map(([chave, nome]) => ({ chave, nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
// O que o João escreveu à mão e nenhuma receita usa: guarda o nome no lugar do true.
export function informarDespensa(despensa, nome, alimentos) {
  const texto = String(nome ?? '').trim().slice(0, 60);
  const alimento = acharAlimento(texto, alimentos)?.id;
  const chave = chaveProduto({ nome: texto, alimento });
  if (!texto || chave === 'n:') return despensa;
  return { ...despensa, [chave]: texto };
}
export function outrosDaDespensa(despensa, conhecidos, catalogo = {}) {
  const vistos = new Set(conhecidos.map((x) => x.chave));
  return Object.keys(despensa ?? {}).filter((k) => despensa[k] && !vistos.has(k))
    .map((chave) => ({ chave, nome: typeof despensa[chave] === 'string' ? despensa[chave] : catalogo[chave]?.nome ?? chave.replace(/^n:/, '') }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
// Sugestão: tem pelo menos um ingrediente em casa e faltam no máximo 2.
export function sugerida(r, despensa) {
  const usa = r.ingredientes.filter((x) => !dispensavel(x)).length;
  const f = faltam(r, despensa).length;
  return f < usa && f <= 2;
}

// ---------- filtros ----------
export const FILTROS_PADRAO = { busca: '', tenho: false, favoritas: false, minhas: false, tempo: 0, poucos: false, etiqueta: '' };
export function filtrar(receitas, f, { despensa = {}, favoritas = {} } = {}) {
  const busca = normalizarNome(f.busca);
  const lista = receitas.filter((r) => (!busca || normalizarNome([r.nome, ...r.ingredientes.map((x) => x.nome), ...r.etiquetas].join(' ')).includes(busca))
    && (!f.tenho || sugerida(r, despensa)) && (!f.favoritas || favoritas[r.id]) && (!f.minhas || !r.pronta)
    && (!f.tempo || (r.tempo && r.tempo <= f.tempo)) && (!f.poucos || r.ingredientes.length <= POUCOS_INGREDIENTES)
    && (!f.etiqueta || r.etiquetas.includes(f.etiqueta)));
  const peso = (r) => [f.tenho ? faltam(r, despensa).length : 0, favoritas[r.id] ? 0 : 1, r.pronta ? 1 : 0];
  return lista.map((r) => [r, peso(r)])
    .sort(([a, x], [b, y]) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || a.nome.localeCompare(b.nome, 'pt-BR')).map(([r]) => r);
}
export const etiquetasDe = (receitas) => [...new Set(receitas.flatMap((r) => r.etiquetas))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

// ---------- lista de compras ----------
function itemLivre(x, q) {
  // Colher, xícara, pitada: no mercado basta saber o que comprar.
  const comprar = UNIDADES.includes(x.un) && q > 0;
  return { nome: x.nome, ...(x.alimento ? { alimento: x.alimento } : {}), qtd: comprar ? (x.un === 'un' ? Math.ceil(q - 1e-9) : Math.round(q * 100) / 100) : null, un: comprar ? x.un : 'un' };
}

// Ingredientes para N porções como itens de mercado; com despensa, só o que falta.
// Água e temperos "a gosto" não entram.
export function itensDeCompra(r, porcoes, catalogo, despensa) {
  return faltam(r, despensa).map((x) => {
    const a = x.alimento && catalogo[x.alimento];
    const q = (x.qtd * porcoes) / r.porcoes;
    if (a && x.qtd > 0) return itemDeAlimento(a, qtdNoAlimento({ ...x, qtd: q }, a));
    return itemLivre(x, q);
  });
}

// Lista única para várias receitas. escolhidas = [{ receita, porcoes }]. Soma o
// mesmo ingrediente antes de arredondar e separa o que já tem em casa.
export function comprasDasReceitas(escolhidas, catalogo, despensa) {
  const somas = new Map(); // alimentoId -> quantidade na unidade dele
  const soltos = new Map();
  const tenho = new Map();
  for (const { receita, porcoes } of escolhidas) {
    const falta = new Set(faltam(receita, despensa));
    for (const x of receita.ingredientes) {
      if (dispensavel(x)) continue;
      if (!falta.has(x)) { tenho.set(chaveProduto(x), x.nome); continue; }
      const a = x.alimento && catalogo[x.alimento];
      if (a && x.qtd > 0) somas.set(a.id, (somas.get(a.id) ?? 0) + qtdNoAlimento({ ...x, qtd: (x.qtd * porcoes) / receita.porcoes }, a));
      else {
        const chave = JSON.stringify([chaveProduto(x), x.un]);
        const q = (x.qtd * porcoes) / receita.porcoes;
        const grupo = soltos.get(chave) ?? { ingrediente: x, qtd: 0 };
        grupo.qtd += q;
        soltos.set(chave, grupo);
      }
    }
  }
  return {
    itens: [...[...somas].map(([id, q]) => itemDeAlimento(catalogo[id], q)), ...[...soltos.values()].map(({ ingrediente, qtd }) => itemLivre(ingrediente, qtd))],
    tenho: [...tenho.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  };
}

// ---------- receitas registradas no dia ----------
// O dia guarda os alimentos somados (como sempre) e, à parte, o que veio de cada
// receita, para a tela mostrar que são valores estimados e permitir desfazer.
export function registroDeReceita(r, catalogo, porcoes, agora) {
  const itens = itensDaReceita(r, catalogo, porcoes);
  return { id: `rr${agora.toString(36)}`, receita: r.id, nome: r.nome, porcoes, itens, kcal: Math.round(somarDia({ itens }, catalogo).kcal) };
}
