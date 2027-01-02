// Cálculos puros (sem DOM, sem armazenamento): metas, totais do dia e sugestões.
import { MICROS, AMINOACIDOS, CHAVES, IDEIAS, CEREBRO } from './nutrientes.js';

export const FATOR_ROTINA = { sentado: 1.3, empe: 1.45, bracal: 1.6 };
// Fase da dieta. As chaves antigas (perder/manter/ganhar) continuam valendo.
// Proteína em g/kg (treino/comum): mais alta no déficit para preservar músculo;
// no bulking um pouco menor, liberando calorias para o carboidrato do treino.
export const OBJETIVOS = {
  perder: { nome: 'Déficit', kcal: 0.8, protTreino: 2.2, protComum: 2.0, gord: 0.8,
    resumo: 'Calorias 20% abaixo da manutenção; proteína mais alta para preservar músculo.' },
  manter: { nome: 'Manutenção', kcal: 1, protTreino: 2.0, protComum: 1.8, gord: 0.9,
    resumo: 'Calorias para manter o peso.' },
  ganhar: { nome: 'Bulking', kcal: 1.1, protTreino: 1.8, protComum: 1.6, gord: 1.0,
    resumo: 'Calorias 10% acima da manutenção, para ganhar massa com pouca gordura.' },
};
export const AJUSTE_OBJETIVO = Object.fromEntries(Object.entries(OBJETIVOS).map(([k, v]) => [k, v.kcal]));

// Cada dia guarda a fase em que foi registrado; sem isso, vale a do perfil.
export function perfilDoDia(perfil, dia) {
  return dia?.objetivo ? { ...perfil, objetivo: dia.objetivo } : perfil;
}
export const EXTRA_TREINO = 0.25;

// Ingestão diária recomendada (IOM/DRI) por sexo e idade. Sódio: limite da OMS.
// EPA + DHA: 0,5 g/dia (ISSFAL/AHA). Creatina: 3 g/dia, referência de desempenho
// (não é nutriente essencial; carnes e peixes dão cerca de 0,4 g por 100 g).
export function metasMicros({ sexo, idade }, kcal) {
  const f = sexo === 'F';
  return {
    fibra: (14 * kcal) / 1000,
    ca: (f && idade > 50) || idade > 70 ? 1200 : 1000,
    fe: f && idade <= 50 ? 18 : 8,
    mg: f ? (idade > 30 ? 320 : 310) : idade > 30 ? 420 : 400,
    fosf: 700,
    k: f ? 2600 : 3400,
    zn: f ? 8 : 11,
    cu: 0.9,
    mn: f ? 1.8 : 2.3,
    se: 55,
    na: 2000,
    vitA: f ? 700 : 900,
    vitC: f ? 75 : 90,
    vitD: idade > 70 ? 20 : 15,
    vitE: 15,
    vitK: f ? 90 : 120,
    b1: f ? 1.1 : 1.2,
    b2: f ? 1.1 : 1.3,
    b3: f ? 14 : 16,
    b5: 5,
    epadha: 0.5,
    ala: f ? 1.1 : 1.6,
    colina: f ? 425 : 550,
    creatina: 3,
    b6: idade > 50 ? (f ? 1.5 : 1.7) : 1.3,
    b9: 400,
    b12: 2.4,
  };
}

// ---------- treino ----------
// MET (equivalente metabólico) por modalidade e intensidade (Compêndio de
// Atividades Físicas, valores arredondados).
export const TREINOS = [
  { id: 'musculacao', nome: 'Musculação', met: { leve: 3.5, moderada: 5, intensa: 6 } },
  { id: 'corrida', nome: 'Corrida', met: { leve: 7, moderada: 9.8, intensa: 11.5 } },
  { id: 'bike', nome: 'Bicicleta', met: { leve: 5.5, moderada: 7.5, intensa: 10 } },
  { id: 'natacao', nome: 'Natação', met: { leve: 6, moderada: 8, intensa: 10 } },
  { id: 'esporte', nome: 'Futebol / esporte', met: { leve: 5, moderada: 7, intensa: 9 } },
  { id: 'luta', nome: 'Luta / funcional', met: { leve: 5, moderada: 7, intensa: 9 } },
  { id: 'caminhada', nome: 'Caminhada', met: { leve: 3, moderada: 3.8, intensa: 5 } },
];
export const INTENSIDADES = [['leve', 'Leve'], ['moderada', 'Moderada'], ['intensa', 'Intensa']];

// Gasto extra do exercício (já descontando o repouso): (MET − 1) × peso × horas.
export function kcalExercicio(perfil, treino) {
  const min = Number(treino?.minutos) || 0;
  if (min <= 0) return 0;
  const t = TREINOS.find((x) => x.id === treino.modalidade) ?? TREINOS[0];
  const met = t.met[treino.intensidade] ?? t.met.moderada;
  return (met - 1) * perfil.peso * (min / 60);
}

// Com IMC acima de 30, proteína e gordura em g por kg do peso total ficariam altas
// demais e espremeriam o carboidrato. Por isso usam o peso de IMC 30 na mesma
// altura (ajuste prático de cálculo, não é meta nem peso ideal).
export const IMC_TETO_MACROS = 30;
export const pesoParaMacros = ({ peso, altura }) => Math.min(peso, IMC_TETO_MACROS * (altura / 100) ** 2);
// Mínimo de carboidrato por dia (RDA da IOM, 130 g): se as contas derem menos, a
// gordura cede até 20% das calorias e depois a proteína até 1,2 g/kg.
export const CARB_MINIMO = 130;
// Piso do déficit: sem acompanhamento profissional, o app não propõe menos que
// 1.200 kcal (F) ou 1.500 kcal (M) por dia, a menos que a própria manutenção já
// seja menor (NHLBI/NIH, guia de tratamento do sobrepeso). Com IMC abaixo de 18,5
// (OMS) o déficit não é aplicado.
export const PISO_DEFICIT = { F: 1200, M: 1500 };
export const IMC_MINIMO_DEFICIT = 18.5;
export const imc = ({ peso, altura }) => peso / (altura / 100) ** 2;

// Mifflin-St Jeor. No dia de treino: com detalhes (modalidade, minutos,
// intensidade) soma o gasto estimado do exercício; sem detalhes, sobe o fator.
// A fase (déficit, manutenção, bulking) ajusta calorias, proteína e gordura.
export function calcularMetas(perfil, tipo, treino = null) {
  const { peso, altura, idade, sexo, rotina, objetivo } = perfil;
  const tmb = 10 * peso + 6.25 * altura - 5 * idade + (sexo === 'F' ? -161 : 5);
  const base = FATOR_ROTINA[rotina] ?? FATOR_ROTINA.sentado;
  const exercicio = tipo === 'treino' ? kcalExercicio(perfil, treino) : 0;
  const fator = tipo === 'treino' && exercicio === 0 ? base + EXTRA_TREINO : base;
  const fase = OBJETIVOS[objetivo] ?? OBJETIVOS.manter;
  const manutencao = tmb * fator + exercicio;
  let kcal = manutencao * fase.kcal;
  let protegido = null; // 'imc' | 'piso' quando o déficit foi suavizado
  if (fase.kcal < 1) {
    const piso = Math.min(manutencao, PISO_DEFICIT[sexo] ?? PISO_DEFICIT.M);
    if (imc(perfil) < IMC_MINIMO_DEFICIT) { kcal = manutencao; protegido = 'imc'; }
    else if (kcal < piso) { kcal = piso; protegido = 'piso'; }
  }
  const ref = pesoParaMacros(perfil);
  let prot = ref * (tipo === 'treino' ? fase.protTreino : fase.protComum);
  let gord = ref * fase.gord;
  // Com o peso de referência, a gordura não desce de 20% das calorias (faixa da IOM).
  if (ref < peso) gord = Math.max(gord, (kcal * 0.2) / 9);
  const falta = () => CARB_MINIMO * 4 - (kcal - prot * 4 - gord * 9); // kcal que faltam para o mínimo
  if (falta() > 0) gord = Math.max(Math.min(gord, (kcal * 0.2) / 9), gord - falta() / 9);
  if (falta() > 0) prot = Math.max(Math.min(prot, ref * 1.2), prot - falta() / 4);
  const carb = Math.max(0, (kcal - prot * 4 - gord * 9) / 4);
  const metas = { tmb, kcal, exercicio, protegido, prot, carb, gord, ...metasMicros(perfil, kcal) };
  for (const a of AMINOACIDOS) metas[a.k] = (a.mgPorKg * peso) / 1000;
  return metas;
}

export function zeros() {
  const t = {};
  for (const k of CHAVES) t[k] = 0;
  return t;
}

// A quantidade digitada é na medida caseira (se o alimento tiver) ou em gramas.
export function gramasDe(alimento, qtd) {
  return alimento.medida ? qtd * alimento.medida.gramas : qtd;
}

// dia = { tipo, itens: {id: qtd}, base: {id: alimento congelado no dia} }
export function somarDia(dia, catalogo) {
  const tot = zeros();
  for (const [id, q] of Object.entries(dia?.itens ?? {})) {
    const qtd = Number(q) || 0;
    const al = dia.base?.[id] ?? catalogo[id];
    if (!al || qtd <= 0) continue;
    const fator = gramasDe(al, qtd) / 100;
    for (const k of CHAVES) tot[k] += (al.n[k] || 0) * fator;
  }
  return tot;
}

// 'ok' (90%+), 'perto' (50–89%), 'baixo' (<50%); limite: 'ok' ou 'acima'.
export function status(valor, meta, limite = false) {
  const pct = meta > 0 ? valor / meta : 0;
  if (limite) return pct > 1 ? 'acima' : 'ok';
  if (pct >= 0.9) return 'ok';
  if (pct >= 0.5) return 'perto';
  return 'baixo';
}

export function contarNaMeta(tot, metas) {
  const micros = MICROS.filter((n) => !n.limite && !n.semMeta);
  return {
    micros: micros.filter((n) => status(tot[n.k], metas[n.k]) === 'ok').length,
    microsTotal: micros.length,
    aminos: AMINOACIDOS.filter((n) => status(tot[n.k], metas[n.k]) === 'ok').length,
    aminosTotal: AMINOACIDOS.length,
  };
}

export function resumoDia(dia, catalogo, perfil) {
  const tot = somarDia(dia, catalogo);
  const metas = calcularMetas(perfilDoDia(perfil, dia), dia.tipo, dia.treino);
  return {
    tot,
    metas,
    kcal: tot.kcal / metas.kcal,
    prot: tot.prot / metas.prot,
    ...contarNaMeta(tot, metas),
  };
}

// Limites de uma sugestão: até 300 g do alimento e até ~400 kcal.
export const MAX_GRAMAS_SUGESTAO = 300;
export const MAX_KCAL_SUGESTAO = 400;

// Ingestão máxima tolerável por dia (UL da IOM, adultos) dos nutrientes que um
// alimento comum do cardápio pode ultrapassar (ex.: selênio da castanha-do-pará).
// Uma sugestão sozinha nunca passa disso.
export const LIMITE_SUPERIOR = { se: 400, zn: 40, fe: 45, cu: 10, vitD: 100, ca: 2500 };

// As sugestões automáticas usam só comida do dia a dia. Suplementos podem ser
// registrados, mas o app não recomenda: isso é conversa com médico ou
// nutricionista. Doces também ficam de fora (achocolatado não é dica de cálcio).
export const paraSugerir = (alimentos) => alimentos.filter((a) => !['suplementos', 'doces'].includes(a.categoria));

function passoMax(al, consumido = {}) {
  const passo = al.medida ? 1 : 10;
  const kcalPorPasso = ((al.n.kcal || 0) * gramasDe(al, passo)) / 100;
  const porKcal = kcalPorPasso > 0 ? Math.floor(MAX_KCAL_SUGESTAO / kcalPorPasso) * passo : Infinity;
  const porPeso = al.medida ? Math.min(8, Math.floor(MAX_GRAMAS_SUGESTAO / al.medida.gramas)) : MAX_GRAMAS_SUGESTAO;
  // Suplementos têm limite por dia (ex.: 1 cápsula de multivitamínico).
  const porDia = al.maxDia > 0 ? al.maxDia : Infinity;
  const porLimite = Math.min(...Object.entries(LIMITE_SUPERIOR).map(([k, ul]) => {
    const porPasso = ((al.n[k] || 0) * gramasDe(al, passo)) / 100;
    return porPasso > 0 ? Math.floor(Math.max(0, ul - (consumido[k] || 0)) / porPasso) * passo : Infinity;
  }));
  return { passo, max: Math.max(0, Math.min(porKcal, porPeso, porDia, porLimite)) };
}

// Melhor alimento do cardápio para fechar um nutriente: maior densidade por caloria
// que feche a meta numa quantidade razoável; se nenhum fechar, o que mais contribui.
export function sugerirPara(alvo, alimentos, consumido) {
  const cands = alimentos
    .map((al) => {
      const { passo, max } = passoMax(al, consumido);
      const porUn = (al.n[alvo.k] || 0) * gramasDe(al, 1) / 100;
      if (max < passo || porUn <= 0 || porUn * (al.medida ? 1 : 100) < alvo.meta * 0.05) return null;
      const qtd = Math.max(passo, Math.ceil(alvo.falta / porUn / passo) * passo);
      return { al, porUn, max, qtd, dens: (al.n[alvo.k] || 0) / Math.max(al.n.kcal || 0, 1) };
    })
    .filter(Boolean);
  if (!cands.length) return null;
  const fecha = cands.filter((c) => c.qtd <= c.max).sort((a, b) => b.dens - a.dens)[0];
  if (fecha) return { alimento: fecha.al, qtd: fecha.qtd, fornece: fecha.porUn * fecha.qtd, parcial: false };
  const melhor = cands.sort((a, b) => b.porUn * b.max - a.porUn * a.max)[0];
  return { alimento: melhor.al, qtd: melhor.max, fornece: melhor.porUn * melhor.max, parcial: true };
}

// prioridade: nutrientes que o João escolheu acompanhar primeiro (no Perfil).
export function sugestoes(tot, metas, todosAlimentos, prioridade = []) {
  const alimentos = paraSugerir(todosAlimentos);
  const alvos = [];
  for (const n of MICROS) {
    if (n.limite || n.semMeta || tot[n.k] >= metas[n.k] * 0.9) continue;
    alvos.push({ ...n, meta: metas[n.k], falta: metas[n.k] - tot[n.k], ideia: IDEIAS[n.k] });
  }
  for (const n of AMINOACIDOS) {
    if (tot[n.k] >= metas[n.k] * 0.9) continue;
    alvos.push({ ...n, meta: metas[n.k], falta: metas[n.k] - tot[n.k], ideia: IDEIAS.amino });
  }
  // Ordem: o que o João escolheu, depois o quadro Cérebro, depois o resto.
  const peso = (a) => (prioridade.includes(a.k) ? 0 : CEREBRO.includes(a.k) ? 1 : 2);
  alvos.sort((a, b) => peso(a) - peso(b));
  for (const a of alvos) {
    a.cerebro = CEREBRO.includes(a.k);
    a.preferido = prioridade.includes(a.k);
  }
  const lista = alvos.map((alvo) => ({ alvo, sugestao: sugerirPara(alvo, alimentos, tot) }));

  // Plano combinado: resolve do nutriente mais em falta para o menos e, a cada
  // escolha, soma o que ela já cobre dos outros (evita alimentos redundantes).
  const plano = {};
  const acumulado = { ...tot };
  const ordem = [...alvos].sort((a, b) => peso(a) - peso(b) || tot[a.k] / a.meta - tot[b.k] / b.meta);
  for (const alvo of ordem) {
    const falta = alvo.meta - acumulado[alvo.k];
    if (falta <= alvo.meta * 0.1) continue;
    const s = sugerirPara({ ...alvo, falta }, alimentos, acumulado);
    if (!s || s.parcial) continue;
    // O total de um alimento no plano respeita o mesmo teto de uma sugestão.
    if ((plano[s.alimento.id] ?? 0) + s.qtd > passoMax(s.alimento).max) continue;
    plano[s.alimento.id] = (plano[s.alimento.id] ?? 0) + s.qtd;
    const fator = gramasDe(s.alimento, s.qtd) / 100;
    for (const k of CHAVES) acumulado[k] += (s.alimento.n[k] || 0) * fator;
  }
  return { lista, plano };
}

// ---------- água ----------
// Referência prática: 35 ml por kg de peso (EFSA: 2 a 2,5 L por dia contando a água
// dos alimentos). No treino: +500 ml, ou ~8 ml por minuto se for mais longo.
export function metaAgua(perfil, tipo, treino = null) {
  const extra = tipo === 'treino' ? Math.max(500, (Number(treino?.minutos) || 0) * 8) : 0;
  return Math.round(perfil.peso * 35 + extra);
}

// ---------- cafeína ----------
export const LIMITE_CAFEINA = 400; // mg/dia para adultos saudáveis (EFSA 2015); na gravidez, 200

// entradas: [{ mg, hora: 'HH:MM' | null }]; ateHora: hora a partir da qual atrapalha o sono.
export function avaliarCafeina(entradas = [], ateHora = 15) {
  const total = entradas.reduce((a, e) => a + (Number(e.mg) || 0), 0);
  const tardias = entradas.filter((e) => e.hora && Number(e.hora.split(':')[0]) >= ateHora);
  return { total, acima: total > LIMITE_CAFEINA, tardias };
}

// ---------- açúcares do dia ----------
// Informação (não alerta) quando 20% ou mais das calorias registradas vêm de
// açúcares totais e há pouca fibra e proteína para o carboidrato do dia. É uma
// conta do app: não mede glicose e não prevê energia, humor nem foco.
export function muitoAcucar(tot) {
  if (!tot || tot.kcal < 150 || tot.carb <= 0) return false;
  const fracaoAcucar = ((tot.acucar || 0) * 4) / tot.kcal;
  const apoio = ((tot.fibra || 0) + (tot.prot || 0)) / tot.carb;
  return fracaoAcucar >= 0.2 && apoio < 0.5;
}
