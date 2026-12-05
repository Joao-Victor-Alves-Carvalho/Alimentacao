// Casos de borda: semana com dados parciais, água e cafeína em dias passados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { metaAgua, avaliarCafeina, resumoDia } from '../js/calculos.js';
import { relatorioSemana } from '../js/bemestar.js';
import { somarDias } from '../js/armazenamento.js';

const dados = JSON.parse(readFileSync(new URL('../data/alimentos.json', import.meta.url), 'utf8'));
const cat = Object.fromEntries(dados.alimentos.map((a) => [a.id, a]));
const perfil = { peso: 80, altura: 178, idade: 30, sexo: 'M', rotina: 'sentado', objetivo: 'manter', cafeinaAte: 15 };
const hoje = '2026-12-05';
const base = { dias: {}, catalogo: cat, perfil, alimentos: dados.alimentos, hoje };

test('relatório: semana só com check-ins (sem comida registrada)', () => {
  const dias = {
    [somarDias(hoje, -1)]: { tipo: 'comum', itens: {}, checkin: { sono: 8, foco: 4 } },
    [somarDias(hoje, -2)]: { tipo: 'comum', itens: {}, checkin: { sono: 6, foco: 2 } },
  };
  const r = relatorioSemana({ ...base, dias });
  assert.equal(r.diasRegistrados, 0);
  assert.equal(r.diasCheckin, 2);
  assert.equal(r.checkin.sono, 7);
  assert.equal(r.checkin.foco, 3);
  assert.equal(r.kcal, null);
  assert.deepEqual(r.cronicos, []);
  assert.ok(r.ajustes.length <= 3);
});

test('relatório: um único dia registrado não gera "nutriente crônico"', () => {
  const dias = { [hoje]: { tipo: 'comum', itens: { ovo: 1 } } };
  const r = relatorioSemana({ ...base, dias });
  assert.equal(r.diasRegistrados, 1);
  assert.deepEqual(r.cronicos, []); // precisa de pelo menos 2 dias abaixo da meta
});

test('relatório: dias de treino sem minutos contam como treino sem somar tempo', () => {
  const dias = {
    [somarDias(hoje, -1)]: { tipo: 'treino', itens: { ovo: 2 } },
    [somarDias(hoje, -3)]: { tipo: 'treino', itens: { ovo: 2 }, treino: { modalidade: 'corrida', intensidade: 'leve', minutos: 30 } },
  };
  const r = relatorioSemana({ ...base, dias });
  assert.equal(r.treinos, 2);
  assert.equal(r.minutosTreino, 30);
  assert.ok(r.kcalTreino > 0);
});

test('cafeína registrada em dia passado (sem hora) não vira aviso de horário', () => {
  const r = avaliarCafeina([{ mg: 200, hora: null }, { mg: 90, hora: null }], 15);
  assert.equal(r.total, 290);
  assert.deepEqual(r.tardias, []);
  // Exatamente no horário-limite já conta como tarde.
  assert.equal(avaliarCafeina([{ mg: 90, hora: '15:00' }], 15).tardias.length, 1);
  assert.equal(avaliarCafeina([{ mg: 90, hora: '14:59' }], 15).tardias.length, 0);
});

test('água de dia passado usa o treino gravado naquele dia', () => {
  const comum = metaAgua(perfil, 'comum');
  assert.equal(metaAgua(perfil, 'treino', null), comum + 500);
  assert.equal(metaAgua(perfil, 'treino', { minutos: 90 }), comum + 720);
  // Dia comum ignora minutos de treino que tenham sobrado no registro.
  assert.equal(metaAgua(perfil, 'comum', { minutos: 90 }), comum);
});

test('resumo de dia passado sem itens não quebra', () => {
  const r = resumoDia({ tipo: 'comum' }, cat, perfil);
  assert.equal(r.tot.kcal, 0);
  assert.ok(r.metas.kcal > 0);
});
