import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARDAPIOS, TIPOS, refeicaoDe, jaSalvo } from '../js/cardapios.js';
import { somarDia } from '../js/calculos.js';

const { alimentos } = JSON.parse(readFileSync(new URL('../data/alimentos.json', import.meta.url)));
const cat = Object.fromEntries(alimentos.map((a) => [a.id, a]));

test('cardápios usam só alimentos do cardápio padrão, com ids e tipos válidos', () => {
  const ids = new Set();
  for (const c of CARDAPIOS) {
    assert.ok(!ids.has(c.id), `id repetido: ${c.id}`);
    ids.add(c.id);
    assert.ok(TIPOS.some((t) => t.id === c.tipo), `${c.id}: tipo inválido`);
    assert.ok(c.nome && c.preparo, `${c.id}: falta nome ou preparo`);
    for (const [id, q] of Object.entries(c.itens)) {
      assert.ok(cat[id], `${c.id}: alimento inexistente ${id}`);
      assert.ok(q > 0, `${c.id}: quantidade inválida de ${id}`);
      if (cat[id].maxDia) assert.ok(q <= cat[id].maxDia, `${c.id}: ${id} acima do máximo por dia`);
    }
  }
});

test('cada cardápio é uma refeição plausível (100 a 1.000 kcal)', () => {
  for (const c of CARDAPIOS) {
    const n = somarDia({ itens: c.itens }, cat);
    assert.ok(n.kcal >= 100 && n.kcal <= 1000, `${c.id}: ${Math.round(n.kcal)} kcal`);
  }
});

test('receita vira refeição salva sem duplicar', () => {
  const r = refeicaoDe(CARDAPIOS[0]);
  assert.equal(r.id, `pronto-${CARDAPIOS[0].id}`);
  assert.deepEqual(r.itens, CARDAPIOS[0].itens);
  assert.notEqual(r.itens, CARDAPIOS[0].itens, 'cópia, não a mesma referência');
  assert.equal(jaSalvo([r], CARDAPIOS[0]), true);
  assert.equal(jaSalvo(undefined, CARDAPIOS[0]), false);
});
