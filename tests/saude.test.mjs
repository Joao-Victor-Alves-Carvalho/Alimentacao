// Travas da auditoria de saúde (docs/AUDITORIA-SAUDE.md). Se uma destas falhar, a
// mudança está reintroduzindo algo que o João pediu para não existir no app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { calcularMetas, sugestoes, somarDia, zeros, gramasDe, LIMITE_SUPERIOR, CARB_MINIMO, PISO_DEFICIT, IMC_MINIMO_DEFICIT, imc, MAX_GRAMAS_SUGESTAO } from '../js/calculos.js';
import { relatorioSemana } from '../js/bemestar.js';
import { IDEIAS, MICROS, AMINOACIDOS } from '../js/nutrientes.js';
import { somarDias } from '../js/armazenamento.js';

const dados = JSON.parse(readFileSync(new URL('../data/alimentos.json', import.meta.url), 'utf8'));
const cat = Object.fromEntries(dados.alimentos.map((a) => [a.id, a]));
const perfil = { peso: 80, altura: 178, idade: 30, sexo: 'M', rotina: 'sentado', objetivo: 'manter' };
const SUPLEMENTOS = new Set(dados.alimentos.filter((a) => a.categoria === 'suplementos').map((a) => a.id));
const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} ≠ ${b}`);

test('Mifflin-St Jeor conferida à mão (homem e mulher)', () => {
  perto(calcularMetas({ ...perfil, peso: 80, altura: 178, idade: 30 }, 'comum').tmb, 1767.5, 1e-9);
  perto(calcularMetas({ ...perfil, sexo: 'F', peso: 60, altura: 165, idade: 40 }, 'comum').tmb, 1270.25, 1e-9);
});

test('nenhum perfil adulto recebe restrição agressiva', () => {
  for (const sexo of ['M', 'F']) for (let peso = 45; peso <= 160; peso += 5) for (let altura = 150; altura <= 200; altura += 5) {
    for (const idade of [19, 35, 50, 65, 80]) for (const rotina of ['sentado', 'empe', 'bracal']) for (const tipo of ['treino', 'comum']) {
      const p = { peso, altura, idade, sexo, rotina };
      const onde = JSON.stringify({ ...p, tipo });
      const manter = calcularMetas({ ...p, objetivo: 'manter' }, tipo);
      for (const objetivo of ['perder', 'manter', 'ganhar']) {
        const m = calcularMetas({ ...p, objetivo }, tipo);
        perto(m.prot * 4 + m.carb * 4 + m.gord * 9, m.kcal, 0.5, `macros somam as calorias ${onde}`);
        assert.ok(m.carb >= CARB_MINIMO - 0.01, `carboidrato ${m.carb} ${onde} ${objetivo}`);
        // Gordura: 15% das calorias (OMS/FAO) ou 0,8 g/kg, para quem gasta muito.
        assert.ok(m.gord * 9 >= m.kcal * 0.15 || m.gord >= 0.8 * peso - 0.01, `gordura ${m.gord} ${onde} ${objetivo}`);
        assert.ok(m.kcal >= m.tmb, `abaixo do gasto em repouso ${onde}`);
      }
      const corte = calcularMetas({ ...p, objetivo: 'perder' }, tipo);
      assert.ok(corte.kcal >= manter.kcal * 0.8 - 0.01, 'déficit nunca passa de 20%');
      assert.ok(corte.kcal >= Math.min(manter.kcal, PISO_DEFICIT[sexo]) - 0.01, `piso ${onde}`);
      if (imc(p) < IMC_MINIMO_DEFICIT) assert.equal(corte.kcal, manter.kcal, `sem déficit com IMC baixo ${onde}`);
    }
  }
});

test('sugestões automáticas nunca usam suplemento nem doce', () => {
  for (const objetivo of ['perder', 'manter', 'ganhar']) for (const prioridade of [[], ['vitD', 'epadha']]) {
    const metas = calcularMetas({ ...perfil, objetivo }, 'treino');
    const { lista, plano } = sugestoes(zeros(), metas, dados.alimentos, prioridade);
    for (const { sugestao: s } of lista) if (s) assert.ok(!SUPLEMENTOS.has(s.alimento.id) && s.alimento.categoria !== 'doces', s.alimento.id);
    for (const id of Object.keys(plano)) assert.ok(!SUPLEMENTOS.has(id), id);
    assert.ok(!lista.some(({ alvo }) => alvo.k === 'creatina'), 'creatina não é meta');
  }
  const dias = {};
  for (let i = 0; i < 6; i++) dias[somarDias('2026-11-26', -i)] = { tipo: 'comum', itens: { 'arroz-branco': 5 } };
  const r = relatorioSemana({ dias, catalogo: cat, perfil, alimentos: dados.alimentos, prioridade: ['vitD'], hoje: '2026-11-26' });
  assert.ok(r.ajustes.some((a) => a.tipo === 'nutriente'));
  for (const a of r.ajustes) if (a.sugestao) assert.ok(!SUPLEMENTOS.has(a.sugestao.alimento.id), a.sugestao.alimento.id);
  assert.ok(!r.cronicos.some((c) => c.k === 'creatina'));
  assert.doesNotMatch(Object.values(IDEIAS).join(' '), /c[áa]psula|suplement|whey|monoidratada|creatina/i);
});

test('sugestões e combinação respeitam o limite superior tolerável e quantidades comíveis', () => {
  const metas = calcularMetas(perfil, 'treino');
  const { lista, plano } = sugestoes(zeros(), metas, dados.alimentos);
  for (const { sugestao: s } of lista) {
    if (!s) continue;
    for (const [k, ul] of Object.entries(LIMITE_SUPERIOR)) {
      const v = (s.alimento.n[k] * gramasDe(s.alimento, s.qtd)) / 100;
      assert.ok(v <= ul, `${s.alimento.id} × ${s.qtd}: ${k} ${v}`);
    }
  }
  for (const [id, q] of Object.entries(plano)) assert.ok(gramasDe(cat[id], q) <= MAX_GRAMAS_SUGESTAO + 1e-9, `${id}: ${gramasDe(cat[id], q)} g`);
  const tot = somarDia({ itens: plano }, cat);
  for (const [k, ul] of Object.entries(LIMITE_SUPERIOR)) assert.ok(tot[k] <= ul, `combinação: ${k} ${tot[k]}`);
});

test('todo nutriente com meta tem ideia de comida', () => {
  for (const n of MICROS) if (!n.limite && !n.semMeta) assert.ok(IDEIAS[n.k], n.k);
  assert.ok(AMINOACIDOS.every((a) => a.mgPorKg > 0));
});

test('as telas não trazem diagnóstico, promessa nem ordem', () => {
  const pasta = new URL('../js/', import.meta.url);
  const telas = readdirSync(pasta).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(f, pasta), 'utf8').replace(/^\s*\/\/.*$/gm, '')).join('\n');
  for (const proibido of [/exames? mostram? baixo/i, /exame também deu/i, /energia instável/i, /pico e queda/i, /limite seguro/i, /\bcure\b|previne doen/i, /Como fechar as metas/, /<span>Coma \$/]) {
    assert.doesNotMatch(telas, proibido);
  }
});

test('sugestões somadas ao diário respeitam os limites avaliados', () => {
  const metas = calcularMetas(perfil, 'comum');
  const tot = { ...zeros(), se: LIMITE_SUPERIOR.se - 1, ca: LIMITE_SUPERIOR.ca - 5 };
  const { lista, plano } = sugestoes(tot, metas, dados.alimentos);
  const combinacao = somarDia({ itens: plano }, cat);
  for (const [k, limite] of Object.entries(LIMITE_SUPERIOR)) {
    assert.ok(tot[k] + combinacao[k] <= limite);
    for (const { sugestao: s } of lista) {
      if (!s) continue;
      const extra = (s.alimento.n[k] * gramasDe(s.alimento, s.qtd)) / 100;
      assert.ok(tot[k] + extra <= limite);
    }
  }
});
