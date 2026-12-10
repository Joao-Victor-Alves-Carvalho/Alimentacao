// Registro de treino (musculação): exercícios, séries (carga × repetições),
// histórico e evolução de carga. Lógica pura, sem DOM.
// Cada série guarda uma cópia do nome do exercício: apagar ou renomear o
// exercício depois não muda os treinos passados.

export const LIMITE_SESSOES = 400;

// Sugestões para começar (o João pode criar qualquer outro nome).
export const SUGESTOES_EXERCICIOS = [
  'Supino reto', 'Supino inclinado', 'Crucifixo', 'Agachamento livre', 'Leg press',
  'Cadeira extensora', 'Mesa flexora', 'Stiff', 'Levantamento terra', 'Panturrilha',
  'Puxada frontal', 'Remada curvada', 'Remada baixa', 'Barra fixa', 'Desenvolvimento',
  'Elevação lateral', 'Rosca direta', 'Rosca martelo', 'Tríceps corda', 'Tríceps francês',
];

export function treinoPadrao() {
  return {
    exercicios: [], // [{ id, nome, descansoMs }] (descansoMs null = usa o padrão da Academia)
    sessoes: [], // [{ id, data: 'AAAA-MM-DD', inicio, fim, series: [{ id, exId, nome, carga, reps, em }] }]
    ativa: null, // id da sessão em andamento
    descansoAuto: true, // inicia o temporizador de descanso ao registrar uma série
  };
}

export function normalizarTreino(t) {
  const p = treinoPadrao();
  const r = { ...p, ...(t || {}) };
  for (const k of ['exercicios', 'sessoes']) if (!Array.isArray(r[k])) r[k] = [];
  if (!r.sessoes.some((s) => s.id === r.ativa && !s.fim)) r.ativa = null;
  r.descansoAuto = r.descansoAuto !== false;
  return r;
}

let seq = 0;
const novoId = (pref, agora) => `${pref}${agora.toString(36)}${(seq++).toString(36)}`;
const chaveNome = (nome) => String(nome || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

// Número digitado no iPhone ("62,5") → 62.5. Vazio ou inválido → NaN.
export function lerNumero(texto) {
  const t = String(texto ?? '').trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
}
export function formatarCarga(kg) {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace('.', ',');
}
export function formatarVolume(kg) {
  return Math.round(kg).toLocaleString('pt-BR');
}

// ---------- exercícios ----------
export function acharExercicio(exercicios, nome) {
  const k = chaveNome(nome);
  return exercicios.find((e) => chaveNome(e.nome) === k) || null;
}
// Devolve a lista com o exercício (sem duplicar pelo nome) e o id dele.
export function garantirExercicio(exercicios, nome, agora) {
  const limpo = String(nome || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!limpo) return { exercicios, id: null };
  const ja = acharExercicio(exercicios, limpo);
  if (ja) return { exercicios, id: ja.id };
  const ex = { id: novoId('e', agora), nome: limpo, descansoMs: null };
  return { exercicios: [...exercicios, ex], id: ex.id };
}

// ---------- sessões ----------
export function sessaoAtiva(t) {
  return t.ativa ? t.sessoes.find((s) => s.id === t.ativa && !s.fim) || null : null;
}
export function iniciarSessao(t, data, agora) {
  if (sessaoAtiva(t)) return t;
  const s = { id: novoId('s', agora), data, inicio: agora, fim: null, exercicios: [], series: [] };
  return { ...t, sessoes: [...t.sessoes, s].slice(-LIMITE_SESSOES), ativa: s.id };
}
function mudarAtiva(t, fn) {
  const s = sessaoAtiva(t);
  if (!s) return t;
  return { ...t, sessoes: t.sessoes.map((x) => (x.id === s.id ? fn(x) : x)) };
}
// Exercício adicionado ao treino de hoje (aparece mesmo antes da 1ª série).
export function adicionarNaSessao(t, exId) {
  return mudarAtiva(t, (s) => ((s.exercicios || []).includes(exId) ? s : { ...s, exercicios: [...(s.exercicios || []), exId] }));
}
export function tirarDaSessao(t, exId) {
  return mudarAtiva(t, (s) => ({ ...s, exercicios: (s.exercicios || []).filter((x) => x !== exId), series: s.series.filter((x) => x.exId !== exId) }));
}
// Série válida: carga ≥ 0 kg (0 = peso do corpo) e 1 a 100 repetições.
export function serieValida(carga, reps) {
  return Number.isFinite(carga) && carga >= 0 && carga <= 1000 && Number.isInteger(reps) && reps >= 1 && reps <= 100;
}
export function registrarSerie(t, { exId, nome, carga, reps }, agora) {
  if (!serieValida(carga, reps)) return t;
  const serie = { id: novoId('r', agora), exId, nome, carga, reps, em: agora };
  return adicionarNaSessao(mudarAtiva(t, (s) => ({ ...s, series: [...s.series, serie] })), exId);
}
export function apagarSerie(t, serieId) {
  return mudarAtiva(t, (s) => ({ ...s, series: s.series.filter((x) => x.id !== serieId) }));
}
// Termina o treino. Sem nenhuma série, a sessão é descartada.
export function terminarSessao(t, agora) {
  const s = sessaoAtiva(t);
  if (!s) return t;
  if (!s.series.length) return { ...t, ativa: null, sessoes: t.sessoes.filter((x) => x.id !== s.id) };
  return { ...t, ativa: null, sessoes: t.sessoes.map((x) => (x.id === s.id ? { ...x, fim: agora } : x)) };
}
export function apagarSessao(t, id) {
  return { ...t, ativa: t.ativa === id ? null : t.ativa, sessoes: t.sessoes.filter((s) => s.id !== id) };
}

// Exercícios do treino, na ordem em que entraram, com as séries de cada um.
export function porExercicio(s, exercicios = []) {
  const ordem = [...(s.exercicios || [])];
  for (const x of s.series) if (!ordem.includes(x.exId)) ordem.push(x.exId);
  return ordem.map((exId) => {
    const series = s.series.filter((x) => x.exId === exId);
    const nome = exercicios.find((e) => e.id === exId)?.nome ?? series[0]?.nome ?? 'Exercício';
    return { exId, nome, series };
  });
}

// ---------- números ----------
export const volume = (series) => series.reduce((a, x) => a + x.carga * x.reps, 0);
// 1RM estimado pela fórmula de Epley (1985): carga × (1 + reps/30).
// Estimativa: vale mais para séries de até ~10 repetições.
export function rm1(carga, reps) {
  return reps <= 1 ? carga : carga * (1 + reps / 30);
}
export function resumoSessao(s) {
  const exs = new Set(s.series.map((x) => x.exId));
  return {
    exercicios: exs.size, series: s.series.length, volume: volume(s.series),
    duracaoMs: Math.max(0, (s.fim || s.inicio) - s.inicio),
  };
}
// Sessões terminadas, da mais nova para a mais antiga.
export function historico(t) {
  return t.sessoes.filter((s) => s.fim).sort((a, b) => b.inicio - a.inicio);
}
// Última série feita do exercício (para já preencher carga e repetições).
export function ultimaSerie(t, exId) {
  let ult = null;
  for (const s of t.sessoes) for (const x of s.series) if (x.exId === exId && (!ult || x.em > ult.em)) ult = x;
  return ult;
}
// Evolução: a melhor série (maior 1RM estimado) de cada treino, em ordem de data.
export function evolucao(t, exId) {
  return t.sessoes
    .filter((s) => s.series.some((x) => x.exId === exId))
    .sort((a, b) => a.inicio - b.inicio)
    .map((s) => {
      const series = s.series.filter((x) => x.exId === exId);
      const melhor = series.reduce((m, x) => (rm1(x.carga, x.reps) > rm1(m.carga, m.reps) ? x : m));
      return {
        sessaoId: s.id, data: s.data, carga: melhor.carga, reps: melhor.reps,
        rm1: rm1(melhor.carga, melhor.reps), series: series.length, volume: volume(series),
      };
    });
}
// Recorde: maior carga levantada e maior 1RM estimado.
export function recorde(t, exId) {
  const ev = evolucao(t, exId);
  if (!ev.length) return null;
  let carga = null;
  for (const s of t.sessoes) for (const x of s.series) if (x.exId === exId && (!carga || x.carga > carga.carga)) carga = x;
  const melhorRm = ev.reduce((m, x) => (x.rm1 > m.rm1 ? x : m));
  return { carga: carga.carga, reps: carga.reps, rm1: melhorRm.rm1, data: melhorRm.data, treinos: ev.length };
}
// A série que acabou de entrar bateu o recorde de 1RM estimado das anteriores?
export function ehRecorde(t, serie) {
  let antes = 0;
  for (const s of t.sessoes) for (const x of s.series) if (x.exId === serie.exId && x.id !== serie.id && x.em < serie.em) antes = Math.max(antes, rm1(x.carga, x.reps));
  return antes > 0 && rm1(serie.carga, serie.reps) > antes;
}
