// Estado salvo no próprio aparelho (localStorage). Nada vai para a internet.
// O app hoje se chama Ambrosia, mas a chave continua a mesma desde a v1: mudá-la
// faria o aparelho abrir sem os registros.
const CHAVE = 'alimentacao:v1';

export const PERFIL_PADRAO = {
  peso: 80, altura: 178, idade: 30, sexo: 'M', rotina: 'sentado', objetivo: 'manter',
  cafeinaAte: 15, // hora a partir da qual a cafeína atrapalha o sono
};

export function estadoVazio() {
  return {
    versao: 1,
    perfil: { ...PERFIL_PADRAO },
    perfilDefinido: false,
    tema: 'sistema', // 'claro' | 'escuro' | 'sistema'
    dias: {}, // 'AAAA-MM-DD' -> { tipo, itens, base, agua, cafeina, checkin: {sono, qualidade, energia, foco, humor}, treino: {modalidade, minutos, intensidade} }
    meus: [], // alimentos cadastrados no próprio app
    removidos: [], // ids de alimentos apagados do cardápio
    lista: {}, // id -> true/false (sobrescreve o padrão da lista rápida)
    refeicoes: [], // [{ id, nome, itens: {id: qtd} }]
    pesos: [], // [{ data, kg }]
    exames: [], // [{ k, valor, data }]
    // Módulos opcionais (receitas.js e compras.js)
    modulos: {}, // { receitas: false } esconde o módulo; sem valor = ligado
    receitas: [], // [{ id, nome, tipo, tempo, porcoes, preparo, etiquetas, ingredientes: [{ nome, qtd, un, alimento? }] }]
    receitasFavoritas: {}, // { receitaId: true }
    despensa: {}, // { produto: true | 'nome digitado' } o que o João disse que tem em casa
    compras: null, // { itens, historico: [{ id, data, itens }], habituais: [...], listas: [{ id, nome, itens }] }
    preferidos: [], // nutrientes que aparecem primeiro nas sugestões
    lembretePeso: true, // false = não mostrar a faixa de pesagem na tela Hoje
  };
}

export function carregar(storage = globalThis.localStorage) {
  try {
    const bruto = storage?.getItem(CHAVE);
    if (!bruto) return estadoVazio();
    return completar(JSON.parse(bruto));
  } catch {
    return estadoVazio();
  }
}

// Preenche o que falta e troca só o que veio num formato que quebraria as telas
// (ex.: null onde deveria haver uma lista). O que o app não conhece é mantido.
function completar(dados) {
  const r = { ...estadoVazio(), ...dados };
  for (const [k, padrao] of Object.entries(estadoVazio())) {
    if (padrao === null || typeof padrao !== 'object') continue;
    const v = r[k];
    if (v === null || typeof v !== 'object' || Array.isArray(v) !== Array.isArray(padrao)) r[k] = padrao;
  }
  r.perfil = { ...PERFIL_PADRAO, ...r.perfil };
  return r;
}

export function salvar(estado, storage = globalThis.localStorage) {
  try {
    storage?.setItem(CHAVE, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}

export function importar(texto) {
  let dados;
  try { dados = JSON.parse(texto); } catch { dados = null; }
  if (!dados || typeof dados !== 'object' || !dados.dias || typeof dados.dias !== 'object' || Array.isArray(dados.dias)) {
    throw new Error('Este arquivo não é um backup do Ambrosia (ou do antigo Alimentação).');
  }
  return completar(dados);
}

// Datas sempre no fuso do aparelho.
export function chaveData(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function dataDeChave(chave) {
  const [a, m, d] = chave.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function somarDias(chave, n) {
  const d = dataDeChave(chave);
  d.setDate(d.getDate() + n);
  return chaveData(d);
}
