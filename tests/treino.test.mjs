import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  treinoPadrao, normalizarTreino, garantirExercicio, iniciarSessao, sessaoAtiva, registrarSerie,
  apagarSerie, terminarSessao, adicionarNaSessao, tirarDaSessao, porExercicio, resumoSessao,
  historico, ultimaSerie, evolucao, recorde, ehRecorde, rm1, lerNumero, formatarCarga, serieValida,
} from '../js/treino.js';
import { normalizarAcademia } from '../js/academia.js';

const T0 = 1_700_000_000_000;
const MIN = 60_000;

function comSupino() {
  const g = garantirExercicio([], 'Supino reto', T0);
  return { t: { ...treinoPadrao(), exercicios: g.exercicios }, id: g.id };
}

test('exercício não duplica pelo nome (maiúsculas, acentos e espaços)', () => {
  const a = garantirExercicio([], '  Elevação   lateral ', T0);
  assert.equal(a.exercicios.length, 1);
  assert.equal(a.exercicios[0].nome, 'Elevação lateral');
  const b = garantirExercicio(a.exercicios, 'elevacao LATERAL', T0);
  assert.equal(b.exercicios.length, 1);
  assert.equal(b.id, a.id);
  assert.equal(garantirExercicio(a.exercicios, '   ', T0).id, null);
});

test('sessão: iniciar, registrar séries, terminar', () => {
  let { t, id } = comSupino();
  t = iniciarSessao(t, '2026-12-10', T0);
  assert.ok(sessaoAtiva(t));
  assert.equal(iniciarSessao(t, '2026-12-10', T0 + 1), t, 'não abre outra sessão com uma em andamento');
  t = registrarSerie(t, { exId: id, nome: 'Supino reto', carga: 60, reps: 10 }, T0 + MIN);
  t = registrarSerie(t, { exId: id, nome: 'Supino reto', carga: 62.5, reps: 8 }, T0 + 3 * MIN);
  t = registrarSerie(t, { exId: id, nome: 'Supino reto', carga: 60, reps: 0 }, T0 + 4 * MIN); // inválida
  assert.equal(sessaoAtiva(t).series.length, 2);
  t = terminarSessao(t, T0 + 45 * MIN);
  assert.equal(sessaoAtiva(t), null);
  const r = resumoSessao(historico(t)[0]);
  assert.deepEqual(r, { exercicios: 1, series: 2, volume: 60 * 10 + 62.5 * 8, duracaoMs: 45 * MIN });
});

test('terminar sem séries descarta a sessão', () => {
  let { t } = comSupino();
  t = terminarSessao(iniciarSessao(t, '2026-12-10', T0), T0 + MIN);
  assert.equal(t.sessoes.length, 0);
  assert.equal(t.ativa, null);
});

test('apagar série e tirar exercício do treino', () => {
  let { t, id } = comSupino();
  const g = garantirExercicio(t.exercicios, 'Agachamento livre', T0);
  t = { ...t, exercicios: g.exercicios };
  t = iniciarSessao(t, '2026-12-10', T0);
  t = adicionarNaSessao(t, g.id);
  t = registrarSerie(t, { exId: id, nome: 'Supino reto', carga: 60, reps: 10 }, T0 + 1);
  assert.deepEqual(porExercicio(sessaoAtiva(t), t.exercicios).map((x) => x.nome), ['Agachamento livre', 'Supino reto']);
  const serieId = sessaoAtiva(t).series[0].id;
  t = apagarSerie(t, serieId);
  assert.equal(sessaoAtiva(t).series.length, 0);
  t = tirarDaSessao(t, g.id);
  assert.deepEqual(porExercicio(sessaoAtiva(t), t.exercicios).map((x) => x.nome), ['Supino reto']);
});

test('1RM de Epley, evolução, recorde e última série', () => {
  assert.equal(rm1(100, 1), 100);
  assert.equal(rm1(60, 10), 80);
  let { t, id } = comSupino();
  // Treino 1: 60×10 (1RM 80). Treino 2: 70×6 (1RM 84) e 75×2 (1RM 80).
  t = iniciarSessao(t, '2026-12-01', T0);
  t = registrarSerie(t, { exId: id, nome: 'Supino reto', carga: 60, reps: 10 }, T0 + 1);
  t = terminarSessao(t, T0 + MIN);
  t = iniciarSessao(t, '2026-12-03', T0 + 2 * 86_400_000);
  t = registrarSerie(t, { exId: id, nome: 'Supino reto', carga: 70, reps: 6 }, T0 + 2 * 86_400_000 + 1);
  t = registrarSerie(t, { exId: id, nome: 'Supino reto', carga: 75, reps: 2 }, T0 + 2 * 86_400_000 + 2);
  t = terminarSessao(t, T0 + 2 * 86_400_000 + MIN);
  const ev = evolucao(t, id);
  assert.deepEqual(ev.map((x) => [x.data, x.carga, x.reps]), [['2026-12-01', 60, 10], ['2026-12-03', 70, 6]]);
  const rec = recorde(t, id);
  assert.equal(rec.carga, 75);
  assert.equal(Math.round(rec.rm1), 84);
  assert.equal(rec.treinos, 2);
  assert.equal(ultimaSerie(t, id).carga, 75);
  const [s1, s2] = t.sessoes;
  assert.equal(ehRecorde(t, s1.series[0]), false, 'a primeira série nunca é recorde');
  assert.equal(ehRecorde(t, s2.series[0]), true);
  assert.equal(ehRecorde(t, s2.series[1]), false);
});

test('números digitados no iPhone e validação', () => {
  assert.equal(lerNumero('62,5'), 62.5);
  assert.ok(Number.isNaN(lerNumero('')));
  assert.equal(formatarCarga(62.5), '62,5');
  assert.equal(formatarCarga(60), '60');
  assert.equal(serieValida(0, 12), true, 'peso do corpo');
  assert.equal(serieValida(-5, 10), false);
  assert.equal(serieValida(50, 8.5), false);
  assert.equal(serieValida(NaN, 8), false);
});

test('dados antigos da Academia ganham o treino sem quebrar', () => {
  const a = normalizarAcademia({ aba: 'cronometro', alarmes: [] });
  assert.deepEqual(a.treino, treinoPadrao());
  assert.equal(normalizarAcademia({ aba: 'treino' }).aba, 'treino');
  const t = normalizarTreino({ sessoes: [{ id: 'x', fim: 5, series: [] }], ativa: 'x', descansoAuto: false });
  assert.equal(t.ativa, null, 'sessão terminada não fica como ativa');
  assert.equal(t.descansoAuto, false);
});
