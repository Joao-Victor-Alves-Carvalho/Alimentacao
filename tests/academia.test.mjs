import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  academiaPadrao, normalizarAcademia, msDe, hmsDe, formatarTimer, formatarCrono, textoDuracao,
  novoTimer, restante, progresso, pausarTimer, retomarTimer, somarTempo, verificarTimers,
  adicionarRecente, apagarRecentes, decorrido, iniciarCrono, pararCrono, zerarCrono, voltaAtual,
  marcarVolta, extremosVoltas, textoRepetir, deveTocar, verificarAlarmes, proximoDisparo,
  novoAlarme, ordenarAlarmes, LIMITE_RECENTES, TOLERANCIA_TOQUE_MS,
} from '../js/academia.js';

test('formatação de tempo', () => {
  assert.equal(msDe(0, 1, 30), 90000);
  assert.deepEqual(hmsDe(3723000), { h: 1, m: 2, s: 3 });
  assert.equal(formatarTimer(90000), '01:30');
  assert.equal(formatarTimer(89001), '01:30'); // contagem regressiva arredonda para cima
  assert.equal(formatarTimer(3723000), '1:02:03');
  assert.equal(formatarTimer(-5), '00:00');
  assert.equal(formatarCrono(83456), '01:23,45');
  assert.equal(formatarCrono(3723450), '1:02:03,45');
  assert.equal(textoDuracao(90000), '1 min 30 s');
  assert.equal(textoDuracao(45000), '45 s');
  assert.equal(textoDuracao(3900000), '1 h 5 min');
  assert.equal(textoDuracao(0), '0 s');
});

test('temporizador: rodar, pausar, retomar, somar e terminar', () => {
  let t = novoTimer(90000, 'Descanso', 'sino', 1000);
  assert.equal(restante(t, 31000), 60000);
  assert.equal(progresso(t, 46000), 0.5);
  t = pausarTimer(t, 31000);
  assert.equal(t.estado, 'pausado');
  assert.equal(restante(t, 999999), 60000); // pausado não anda
  t = retomarTimer(t, 100000);
  assert.equal(restante(t, 100000), 60000);
  t = somarTempo(t, 60000, 100000);
  assert.equal(restante(t, 100000), 120000);
  assert.equal(t.totalMs, 150000);
  const r = verificarTimers([t], 220000 + 10);
  assert.equal(r.timers[0].estado, 'terminado');
  assert.equal(r.acabaram.length, 1);
  assert.ok(r.acabaram[0].tocar);
});

test('temporizador que acabou com o app fechado há muito tempo não toca', () => {
  const t = novoTimer(60000, '', 'sino', 0);
  const r = verificarTimers([t], 60000 + TOLERANCIA_TOQUE_MS + 1);
  assert.equal(r.timers[0].estado, 'terminado');
  assert.equal(r.acabaram[0].tocar, false);
  assert.equal(verificarTimers([novoTimer(60000, '', 'sino', 0)], 30000).acabaram.length, 0);
});

test('recentes: mais novo no topo, sem repetir, com limite, e apagar selecionados', () => {
  let r = [];
  r = adicionarRecente(r, 90000, 'Descanso', 'sino', 1);
  r = adicionarRecente(r, 60000, 'Prancha', 'bipe', 2);
  r = adicionarRecente(r, 90000, 'Descanso', 'sino', 3); // repetido sobe para o topo
  assert.deepEqual(r.map((x) => x.ms), [90000, 60000]);
  r = adicionarRecente(r, 90000, 'Outro', 'sino', 4); // mesma duração, rótulo diferente: entra
  assert.equal(r.length, 3);
  for (let i = 0; i < 20; i++) r = adicionarRecente(r, 1000 * (i + 1), '', 'sino', 10 + i);
  assert.equal(r.length, LIMITE_RECENTES);
  const ids = r.slice(0, 3).map((x) => x.id);
  assert.equal(apagarRecentes(r, ids).length, LIMITE_RECENTES - 3);
});

test('cronômetro: iniciar, parar, voltas e extremos', () => {
  let c = zerarCrono();
  c = iniciarCrono(c, 1000);
  c = marcarVolta(c, 11000); // volta 1: 10 s
  c = marcarVolta(c, 16000); // volta 2: 5 s
  c = marcarVolta(c, 28000); // volta 3: 12 s
  assert.deepEqual(c.voltas, [10000, 5000, 12000]);
  assert.equal(voltaAtual(c, 30000), 2000);
  c = pararCrono(c, 30000);
  assert.equal(decorrido(c, 999999), 29000); // parado não anda
  assert.deepEqual(marcarVolta(c, 40000).voltas.length, 3); // volta só com ele rodando
  assert.deepEqual(extremosVoltas(c.voltas), { melhor: 1, pior: 2 });
  assert.deepEqual(extremosVoltas([5000]), { melhor: -1, pior: -1 });
  c = iniciarCrono(c, 50000);
  assert.equal(decorrido(c, 51000), 30000);
});

test('alarmes: repetir, disparo único por minuto, "uma vez" desliga, soneca', () => {
  assert.equal(textoRepetir([]), 'Uma vez');
  assert.equal(textoRepetir([1, 2, 3, 4, 5]), 'Dias úteis');
  assert.equal(textoRepetir([6, 0]), 'Fins de semana');
  assert.equal(textoRepetir([0, 1, 2, 3, 4, 5, 6]), 'Todos os dias');
  assert.equal(textoRepetir([3, 1]), 'Seg, Qua');

  const seg = new Date(2026, 11, 7, 6, 30, 10); // segunda-feira 06:30
  const util = novoAlarme({ hora: '06:30', dias: [1, 2, 3, 4, 5] }, 1);
  assert.ok(deveTocar(util, seg));
  assert.ok(!deveTocar(util, new Date(2026, 11, 6, 6, 30))); // domingo
  assert.ok(!deveTocar({ ...util, ativo: false }, seg));

  let r = verificarAlarmes([util], seg);
  assert.equal(r.tocar.length, 1);
  r = verificarAlarmes(r.alarmes, new Date(2026, 11, 7, 6, 30, 40)); // mesmo minuto: não repete
  assert.equal(r.tocar.length, 0);

  const unico = novoAlarme({ hora: '06:30' }, 2);
  const r2 = verificarAlarmes([unico], seg);
  assert.equal(r2.alarmes[0].ativo, false);

  const comSoneca = { ...r2.alarmes[0], soneca: seg.getTime() + 60000 };
  assert.equal(verificarAlarmes([comSoneca], new Date(seg.getTime() + 61000)).tocar.length, 1);
});

test('alarmes: próximo disparo e ordem', () => {
  const agora = new Date(2026, 11, 5, 22, 0); // sábado 22:00
  const util = novoAlarme({ hora: '06:30', dias: [1, 2, 3, 4, 5] }, 1);
  const p = proximoDisparo(util, agora);
  assert.equal(p.getDay(), 1); // segunda
  assert.equal(p.getHours(), 6);
  assert.equal(proximoDisparo({ ...util, ativo: false }, agora), null);
  const amanha = proximoDisparo(novoAlarme({ hora: '21:00' }, 2), agora);
  assert.equal(amanha.getDate(), 6);
  const ord = ordenarAlarmes([novoAlarme({ hora: '18:00' }, 3), novoAlarme({ hora: '06:00' }, 4)]);
  assert.deepEqual(ord.map((a) => a.hora), ['06:00', '18:00']);
});

test('estado salvo antigo é completado com o padrão', () => {
  const n = normalizarAcademia({ padrao: { ms: 60000 }, recentes: 'x', aba: 'invalida' });
  assert.equal(n.padrao.ms, 60000);
  assert.equal(n.padrao.rotulo, academiaPadrao().padrao.rotulo);
  assert.deepEqual(n.recentes, []);
  assert.equal(n.aba, 'temporizadores');
  assert.deepEqual(normalizarAcademia(undefined), academiaPadrao());
});

test('atalhos: ler duração digitada, rótulo do círculo e limite', async () => {
  const { lerDuracao, rotuloAtalho, adicionarAtalho, LIMITE_ATALHOS } = await import('../js/academia.js');
  assert.equal(lerDuracao('1:30'), 90000);
  assert.equal(lerDuracao('45s'), 45000);
  assert.equal(lerDuracao('2'), 120000);
  assert.equal(lerDuracao('1,5'), 90000);
  assert.equal(lerDuracao('1:02:03'), 3723000);
  assert.equal(lerDuracao('1:75'), 0);
  assert.equal(lerDuracao('abc'), 0);
  assert.deepEqual(rotuloAtalho(60000), { valor: '1', unidade: 'MIN' });
  assert.deepEqual(rotuloAtalho(90000), { valor: '1:30', unidade: 'MIN' });
  assert.deepEqual(rotuloAtalho(45000), { valor: '45', unidade: 'S' });
  assert.deepEqual(rotuloAtalho(3600000), { valor: '1', unidade: 'H' });
  let a = [60000];
  a = adicionarAtalho(a, 30000);
  a = adicionarAtalho(a, 60000); // repetido não entra
  assert.deepEqual(a, [30000, 60000]);
  for (let i = 1; i <= 10; i++) a = adicionarAtalho(a, i * 1000);
  assert.equal(a.length, LIMITE_ATALHOS);
  assert.deepEqual(normalizarAcademia({}).atalhos, academiaPadrao().atalhos);
});
