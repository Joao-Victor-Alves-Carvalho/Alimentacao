// Auditoria de coerência dos alimentos: pega erro de digitação e de unidade
// (mg × µg, porção × 100 g) em qualquer cadastro novo, de qualquer agente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dados = JSON.parse(readFileSync(new URL('../data/alimentos.json', import.meta.url), 'utf8'));
const AMINO = ['his', 'ile', 'leu', 'lys', 'metcys', 'phetyr', 'thr', 'trp', 'val'];

// Máximo plausível por 100 g de alimento comum (suplementos ficam de fora).
const MAX = {
  ca: 1500, fe: 20, mg: 600, k: 3000, na: 2500, zn: 15, vitA: 2000, vitC: 200,
  vitD: 25, b12: 20, se: 2000, vitK: 600, b9: 400, colina: 400,
};

// Exceções conferidas e documentadas (valor correto apesar de fugir da regra).
const EXCECOES = {
  'alface:fibra': 'TACO (alface crespa): fibra 1,8 g e carboidrato 1,7 g, diferença de método de análise',
  'nescau:ca': 'rótulo: 420 mg de cálcio por 20 g (achocolatado fortificado)',
};
const excecao = (id, k) => `${id}:${k}` in EXCECOES;

test('aminoácidos essenciais coerentes com a proteína', () => {
  for (const { id, n } of dados.alimentos) {
    const soma = AMINO.reduce((s, k) => s + n[k], 0);
    if (n.prot > 0) assert.ok(soma <= n.prot * 0.6, `${id}: aminoácidos ${soma.toFixed(2)} g > 60% de ${n.prot} g de proteína`);
    if (n.prot >= 1) assert.ok(soma > 0, `${id}: tem proteína mas nenhum aminoácido`);
    if (n.prot >= 3) assert.ok(soma >= n.prot * 0.25, `${id}: aminoácidos ${soma.toFixed(2)} g baixos para ${n.prot} g de proteína`);
  }
});

test('fibra e açúcar não passam do carboidrato; macros cabem em 100 g', () => {
  for (const { id, n } of dados.alimentos) {
    if (n.carb > 0 && !excecao(id, 'fibra')) assert.ok(n.fibra <= n.carb + 1e-9, `${id}: fibra ${n.fibra} > carboidrato ${n.carb}`);
    assert.ok(n.acucar <= n.carb + 1e-9, `${id}: açúcar ${n.acucar} > carboidrato ${n.carb}`);
    assert.ok(n.prot + n.carb + n.gord <= 101, `${id}: macros somam mais de 100 g`);
  }
});

test('micronutrientes dentro do plausível por 100 g (fora suplementos)', () => {
  for (const { id, categoria, n } of dados.alimentos) {
    if (categoria === 'suplementos') continue;
    for (const [k, max] of Object.entries(MAX)) {
      if (excecao(id, k)) continue;
      assert.ok((n[k] || 0) <= max, `${id}: ${k} = ${n[k]} acima do plausível (${max}) por 100 g — erro de unidade?`);
    }
  }
});

test('exceções da auditoria ainda existem e continuam fora da regra', () => {
  const porId = Object.fromEntries(dados.alimentos.map((a) => [a.id, a]));
  assert.ok(porId.alface.n.fibra > porId.alface.n.carb);
  assert.ok(porId.nescau.n.ca > MAX.ca);
});
