// Academia: lógica pura de temporizadores, cronômetro e alarmes (sem DOM).
// Tudo é calculado a partir de horários (Date.now()), não de contadores: assim o
// tempo continua certo mesmo com o app em segundo plano ou fechado.

import { normalizarTreino, treinoPadrao } from './treino.js';

export const SONS = [
  { id: 'sino', nome: 'Sino' },
  { id: 'bipe', nome: 'Bipe' },
  { id: 'radar', nome: 'Radar' },
  { id: 'suave', nome: 'Suave' },
];
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const LIMITE_RECENTES = 12;
export const SONECA_MS = 9 * 60 * 1000;
// Timer que terminou há mais que isto (app estava fechado) não toca: só aparece como terminado.
export const TOLERANCIA_TOQUE_MS = 60 * 1000;

export function academiaPadrao() {
  return {
    aba: 'temporizadores', // 'treino' | 'alarmes' | 'cronometro' | 'temporizadores'
    padrao: { ms: 90 * 1000, rotulo: 'Descanso', som: 'sino' },
    atalhos: [45 * 1000, 60 * 1000, 90 * 1000, 120 * 1000], // círculos de início rápido
    somAlarme: 'radar',
    telaLigada: true,
    recentes: [], // [{ id, ms, rotulo, som, em }]
    timers: [], // [{ id, rotulo, som, totalMs, fimEm, restanteMs, estado }]
    cronometro: { inicio: null, acumulado: 0, voltas: [] },
    alarmes: [], // [{ id, hora: 'HH:MM', rotulo, dias: [0..6], som, adiar, ativo, ultimoDisparo, soneca }]
    treino: treinoPadrao(), // registro de treino (treino.js)
  };
}

// Completa um estado salvo antigo com os campos novos (dados do João nunca quebram).
export function normalizarAcademia(a) {
  const p = academiaPadrao();
  const r = { ...p, ...(a || {}) };
  r.padrao = { ...p.padrao, ...(a?.padrao || {}) };
  r.cronometro = { ...p.cronometro, ...(a?.cronometro || {}) };
  for (const k of ['recentes', 'timers', 'alarmes']) if (!Array.isArray(r[k])) r[k] = [];
  if (!Array.isArray(r.atalhos)) r.atalhos = p.atalhos;
  if (!['treino', 'alarmes', 'cronometro', 'temporizadores'].includes(r.aba)) r.aba = p.aba;
  r.treino = normalizarTreino(a?.treino);
  return r;
}

// ---------- formatação ----------
const d2 = (n) => String(n).padStart(2, '0');

export function msDe(h, m, s) {
  return ((Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0)) * 1000;
}
export function hmsDe(ms) {
  const tot = Math.max(0, Math.round(ms / 1000));
  return { h: Math.floor(tot / 3600), m: Math.floor((tot % 3600) / 60), s: tot % 60 };
}
// Contagem regressiva: arredonda para cima (mostra 00:01 até o último instante).
export function formatarTimer(ms) {
  const tot = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(tot / 3600), m = Math.floor((tot % 3600) / 60), s = tot % 60;
  return h ? `${h}:${d2(m)}:${d2(s)}` : `${d2(m)}:${d2(s)}`;
}
// Cronômetro: minutos:segundos,centésimos (com horas quando passar de 1 h).
export function formatarCrono(ms) {
  const v = Math.max(0, Math.floor(ms));
  const h = Math.floor(v / 3600000), m = Math.floor((v % 3600000) / 60000);
  const s = Math.floor((v % 60000) / 1000), cs = Math.floor((v % 1000) / 10);
  return `${h ? `${h}:${d2(m)}` : d2(m)}:${d2(s)},${d2(cs)}`;
}
// Duração por extenso, para a lista de recentes: "1 min 30 s", "45 s", "1 h 5 min".
export function textoDuracao(ms) {
  const { h, m, s } = hmsDe(ms);
  const p = [];
  if (h) p.push(`${h} h`);
  if (m) p.push(`${m} min`);
  if (s || !p.length) p.push(`${s} s`);
  return p.join(' ');
}

// Atalhos: "1:30" ou "90s" ou "2" (minutos) → ms. Devolve 0 se não entender.
export const LIMITE_ATALHOS = 6;
export function lerDuracao(texto) {
  const t = String(texto || '').trim().toLowerCase().replace(',', '.');
  let m;
  if ((m = t.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/))) return msDe(m[1], m[2], m[3]);
  if ((m = t.match(/^(\d{1,3}):(\d{1,2})$/))) return Number(m[2]) < 60 ? msDe(0, m[1], m[2]) : 0;
  if ((m = t.match(/^(\d{1,4})\s*s$/))) return msDe(0, 0, m[1]);
  if ((m = t.match(/^(\d{1,3})(\.\d+)?\s*(min|m)?$/))) return Math.round(Number(m[1] + (m[2] || '')) * 60) * 1000;
  return 0;
}
// Texto do círculo de atalho: número grande + unidade pequena ("1" "MIN", "45" "S", "1:30" "MIN").
export function rotuloAtalho(ms) {
  const { h, m, s } = hmsDe(ms);
  if (h) return { valor: m ? `${h}:${d2(m)}` : String(h), unidade: 'H' };
  if (!m) return { valor: String(s), unidade: 'S' };
  return { valor: s ? `${m}:${d2(s)}` : String(m), unidade: 'MIN' };
}
export function adicionarAtalho(atalhos, ms, limite = LIMITE_ATALHOS) {
  if (!(ms > 0) || atalhos.includes(ms)) return atalhos;
  return [...atalhos, ms].sort((a, b) => a - b).slice(0, limite);
}

// ---------- temporizadores ----------
let seq = 0;
const novoId = (pref, agora) => `${pref}${agora.toString(36)}${(seq++).toString(36)}`;

export function novoTimer(totalMs, rotulo, som, agora) {
  return { id: novoId('t', agora), rotulo, som, totalMs, fimEm: agora + totalMs, restanteMs: totalMs, estado: 'rodando' };
}
export function restante(t, agora) {
  if (t.estado === 'rodando') return Math.max(0, t.fimEm - agora);
  if (t.estado === 'terminado') return 0;
  return t.restanteMs;
}
export function progresso(t, agora) {
  return t.totalMs > 0 ? Math.min(1, Math.max(0, restante(t, agora) / t.totalMs)) : 0;
}
export function pausarTimer(t, agora) {
  if (t.estado !== 'rodando') return t;
  return { ...t, estado: 'pausado', restanteMs: restante(t, agora), fimEm: null };
}
export function retomarTimer(t, agora) {
  if (t.estado !== 'pausado') return t;
  return { ...t, estado: 'rodando', fimEm: agora + t.restanteMs };
}
export function somarTempo(t, ms, agora) {
  if (t.estado === 'rodando') return { ...t, totalMs: t.totalMs + ms, fimEm: t.fimEm + ms };
  if (t.estado === 'pausado') return { ...t, totalMs: t.totalMs + ms, restanteMs: t.restanteMs + ms };
  return novoTimer(ms, t.rotulo, t.som, agora); // terminado: recomeça com o tempo somado
}
// Timers que acabaram agora. `tocar` = acabou há pouco (o app estava aberto ou foi aberto logo depois).
export function verificarTimers(timers, agora) {
  const acabaram = [];
  const novos = timers.map((t) => {
    if (t.estado !== 'rodando' || t.fimEm > agora) return t;
    acabaram.push({ timer: t, tocar: agora - t.fimEm <= TOLERANCIA_TOQUE_MS });
    return { ...t, estado: 'terminado', restanteMs: 0 };
  });
  return { timers: novos, acabaram };
}

// Recentes: o mais novo no topo, sem repetir a mesma duração + rótulo.
export function adicionarRecente(recentes, ms, rotulo, som, agora, limite = LIMITE_RECENTES) {
  const resto = recentes.filter((r) => !(r.ms === ms && (r.rotulo || '') === (rotulo || '')));
  return [{ id: novoId('r', agora), ms, rotulo, som, em: agora }, ...resto].slice(0, limite);
}
export function apagarRecentes(recentes, ids) {
  const s = new Set(ids);
  return recentes.filter((r) => !s.has(r.id));
}

// ---------- cronômetro ----------
export function decorrido(c, agora) {
  return c.acumulado + (c.inicio !== null && c.inicio !== undefined ? agora - c.inicio : 0);
}
export const rodando = (c) => c.inicio !== null && c.inicio !== undefined;
export function iniciarCrono(c, agora) {
  return rodando(c) ? c : { ...c, inicio: agora };
}
export function pararCrono(c, agora) {
  return rodando(c) ? { ...c, acumulado: decorrido(c, agora), inicio: null } : c;
}
export function zerarCrono() {
  return { inicio: null, acumulado: 0, voltas: [] };
}
export function voltaAtual(c, agora) {
  return decorrido(c, agora) - c.voltas.reduce((a, v) => a + v, 0);
}
export function marcarVolta(c, agora) {
  return rodando(c) ? { ...c, voltas: [...c.voltas, voltaAtual(c, agora)] } : c;
}
// Índices da volta mais rápida e da mais lenta (só com 2 ou mais voltas completas).
export function extremosVoltas(voltas) {
  if (voltas.length < 2) return { melhor: -1, pior: -1 };
  let melhor = 0, pior = 0;
  voltas.forEach((v, i) => {
    if (v < voltas[melhor]) melhor = i;
    if (v > voltas[pior]) pior = i;
  });
  return { melhor, pior };
}

// ---------- alarmes ----------
export function textoRepetir(dias = []) {
  const s = [...new Set(dias)].sort((a, b) => a - b);
  if (!s.length) return 'Uma vez';
  if (s.length === 7) return 'Todos os dias';
  if (s.join() === '1,2,3,4,5') return 'Dias úteis';
  if (s.join() === '0,6') return 'Fins de semana';
  return s.map((d) => DIAS_CURTOS[d]).join(', ');
}
export function chaveMinuto(d) {
  return `${d.getFullYear()}-${d2(d.getMonth() + 1)}-${d2(d.getDate())} ${d2(d.getHours())}:${d2(d.getMinutes())}`;
}
// O alarme toca no minuto marcado, nos dias escolhidos, uma vez por minuto.
export function deveTocar(a, agora) {
  if (!a.ativo) return false;
  const [h, m] = String(a.hora).split(':').map(Number);
  if (agora.getHours() !== h || agora.getMinutes() !== m) return false;
  if (a.dias?.length && !a.dias.includes(agora.getDay())) return false;
  return a.ultimoDisparo !== chaveMinuto(agora);
}
// Verifica todos os alarmes (horário e soneca). Devolve os novos estados e quais tocar.
export function verificarAlarmes(alarmes, agora) {
  const tocar = [];
  const novos = alarmes.map((a) => {
    if (a.soneca && a.soneca <= agora.getTime()) {
      tocar.push(a);
      return { ...a, soneca: null };
    }
    if (!deveTocar(a, agora)) return a;
    tocar.push(a);
    // "Uma vez": desliga depois de tocar.
    return { ...a, ultimoDisparo: chaveMinuto(agora), ativo: a.dias?.length ? a.ativo : false };
  });
  return { alarmes: novos, tocar };
}
// Próximo disparo (para mostrar "toca em 7 h 20 min").
export function proximoDisparo(a, agora) {
  if (!a.ativo) return null;
  if (a.soneca) return new Date(a.soneca);
  const [h, m] = String(a.hora).split(':').map(Number);
  for (let i = 0; i <= 7; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i, h, m, 0, 0);
    if (d <= agora) continue;
    if (a.dias?.length && !a.dias.includes(d.getDay())) continue;
    return d;
  }
  return null;
}
export function ordenarAlarmes(alarmes) {
  return [...alarmes].sort((a, b) => (a.hora < b.hora ? -1 : a.hora > b.hora ? 1 : 0));
}
export function novoAlarme(dados, agora) {
  return {
    id: novoId('a', agora), hora: dados.hora || '07:00', rotulo: dados.rotulo || '',
    dias: [...new Set(dados.dias || [])].sort((x, y) => x - y), som: dados.som || 'radar',
    adiar: dados.adiar !== false, ativo: true, ultimoDisparo: null, soneca: null,
  };
}
