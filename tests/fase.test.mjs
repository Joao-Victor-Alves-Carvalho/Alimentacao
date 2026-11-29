import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularMetas, perfilDoDia, resumoDia, OBJETIVOS } from '../js/calculos.js';

const dados = JSON.parse(readFileSync(new URL('../data/alimentos.json', import.meta.url), 'utf8'));
const cat = Object.fromEntries(dados.alimentos.map((a) => [a.id, a]));
const base = { peso: 80, altura: 178, idade: 30, sexo: 'M', rotina: 'sentado' };
const com = (objetivo) => ({ ...base, objetivo });

test('fases: déficit < manutenção < bulking em calorias', () => {
  for (const tipo of ['comum', 'treino']) {
    const d = calcularMetas(com('perder'), tipo);
    const m = calcularMetas(com('manter'), tipo);
    const b = calcularMetas(com('ganhar'), tipo);
    assert.ok(d.kcal < m.kcal && m.kcal < b.kcal, tipo);
    assert.ok(Math.abs(d.kcal - m.kcal * 0.8) < 1e-6);
    assert.ok(Math.abs(b.kcal - m.kcal * 1.1) < 1e-6);
  }
});

test('fases: proteína mais alta no déficit, gordura e carboidrato seguem a fase', () => {
  const d = calcularMetas(com('perder'), 'treino');
  const m = calcularMetas(com('manter'), 'treino');
  const b = calcularMetas(com('ganhar'), 'treino');
  assert.equal(d.prot, 176); // 2,2 g/kg
  assert.equal(m.prot, 160); // 2,0 g/kg
  assert.equal(b.prot, 144); // 1,8 g/kg
  assert.equal(calcularMetas(com('perder'), 'comum').prot, 160); // 2,0 g/kg
  assert.equal(d.gord, 64);
  assert.equal(b.gord, 80);
  assert.ok(d.carb > 0 && d.carb < m.carb && m.carb < b.carb);
  // Macros fecham as calorias.
  for (const x of [d, m, b]) assert.ok(Math.abs(x.prot * 4 + x.carb * 4 + x.gord * 9 - x.kcal) < 1e-6);
});

test('cada dia usa a fase gravada nele (histórico não muda ao trocar de fase)', () => {
  const perfilAtual = com('ganhar');
  const diaAntigo = { tipo: 'comum', objetivo: 'perder', itens: { 'frango-peito': 200 } };
  const diaSemFase = { tipo: 'comum', itens: { 'frango-peito': 200 } };
  assert.equal(perfilDoDia(perfilAtual, diaAntigo).objetivo, 'perder');
  assert.equal(perfilDoDia(perfilAtual, diaSemFase).objetivo, 'ganhar');
  const r = resumoDia(diaAntigo, cat, perfilAtual);
  assert.ok(Math.abs(r.metas.kcal - calcularMetas(com('perder'), 'comum').kcal) < 1e-6);
});

test('fase desconhecida cai na manutenção e as chaves antigas continuam valendo', () => {
  assert.deepEqual(Object.keys(OBJETIVOS), ['perder', 'manter', 'ganhar']);
  assert.equal(calcularMetas(com('xyz'), 'comum').kcal, calcularMetas(com('manter'), 'comum').kcal);
});
