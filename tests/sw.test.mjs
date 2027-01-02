// O service worker divide a origem (github.io) com outros apps, e os caches são
// da origem inteira. Estes testes garantem que ele só apaga e só lê os próprios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const RAIZ = new URL('../', import.meta.url);
const CODIGO = readFileSync(new URL('sw.js', RAIZ), 'utf8');
const BASE = 'https://exemplo.github.io/Alimentacao/';
const ATUAL = CODIGO.match(/^const VERSAO = '([^']+)'/m)[1];

// Caches fictícios de outros apps, incluindo nomes parecidos com os nossos.
const DE_OUTROS = [
  'alexandria-v1', 'alexandria-v25', 'renaissance-shell-v3', 'workbox-precache-v2-https://exemplo.github.io/Alexandria/', 'v24', '',
  'alimentacao', 'alimentacao-v', 'alimentacao-v2-fotos', 'alimentacao-vegana-v1', 'minha-alimentacao-v3', 'Alimentacao-v9', 'alimentacao-v9\n',
];

// Cache Storage de mentira, com a mesma regra do navegador: caches.match procura em todos, na ordem de criação.
function navegador(iniciais = {}) {
  const abs = (r) => new URL(typeof r === 'string' ? r : r.url, BASE).href;
  const semBusca = (u) => u.split('?')[0];
  const guardados = new Map(Object.entries(iniciais).map(([n, e]) => [n, new Map(Object.entries(e).map(([u, t]) => [abs(u), t]))]));
  const achar = (m, r, o) => [...m].find(([u]) => (o?.ignoreSearch ? semBusca(u) === semBusca(abs(r)) : u === abs(r)))?.[1];
  const cache = (m) => ({
    addAll: async (l) => { for (const u of l) m.set(abs(u), `novo:${u}`); },
    put: async (r, resp) => { m.set(abs(r), resp.texto); },
    match: async (r, o) => achar(m, r, o),
  });
  const caches = {
    keys: async () => [...guardados.keys()],
    open: async (n) => { if (!guardados.has(n)) guardados.set(n, new Map()); return cache(guardados.get(n)); },
    delete: async (n) => guardados.delete(n),
    match: async (r, o) => { for (const m of guardados.values()) { const x = achar(m, r, o); if (x) return x; } },
  };
  const ouvintes = {};
  const estado = { rede: null, assumiu: false };
  const self = {
    registration: { scope: BASE }, addEventListener: (t, f) => { ouvintes[t] = f; },
    skipWaiting: async () => {}, clients: { claim: async () => { estado.assumiu = true; } },
  };
  runInNewContext(CODIGO, { self, caches, URL, Promise, Response, fetch: async (r) => { if (!estado.rede) throw new TypeError('sem rede'); return estado.rede(r); } });
  const disparar = async (tipo, extra = {}) => {
    let resposta;
    const tarefas = [];
    ouvintes[tipo]({ ...extra, waitUntil: (p) => tarefas.push(p), respondWith: (p) => { resposta = p; } });
    await Promise.all(tarefas);
    return resposta;
  };
  const pedir = (u, mode = 'same-origin') => disparar('fetch', { request: { method: 'GET', url: abs(u), mode } });
  return { guardados, estado, disparar, pedir };
}
const copia = (guardados, nomes) => nomes.map((n) => [n, guardados.has(n) ? [...guardados.get(n)] : 'APAGADO']);

test('a versão atual segue o formato que identifica os caches deste app', () => {
  assert.match(ATUAL, /^alimentacao-v\d+$/);
});

test('atualização apaga as versões antigas deste app e nenhum cache de outro app', async () => {
  const n = Number(ATUAL.match(/\d+$/)[0]);
  const antigas = Array.from({ length: n - 1 }, (_, i) => `alimentacao-v${i + 1}`);
  const b = navegador(Object.fromEntries([...DE_OUTROS, ...antigas].map((c) => [c, { '/x': `conteudo ${c}` }])));
  const antes = copia(b.guardados, DE_OUTROS);
  await b.disparar('install');
  await b.disparar('activate');
  assert.deepEqual(copia(b.guardados, DE_OUTROS), antes, 'caches de outros apps intactos, com o conteúdo');
  assert.deepEqual([...b.guardados.keys()].sort(), [...DE_OUTROS, ATUAL].sort(), 'sobram só os outros e a versão atual');
  assert.equal(b.estado.assumiu, true);
});

test('sem rede, responde só com o próprio cache, mesmo que outro app tenha a mesma URL', async () => {
  const b = navegador({ 'alexandria-v1': { './': 'ALHEIO', 'index.html': 'ALHEIO', 'js/app.js': 'ALHEIO', 'so-da-alexandria.js': 'ALHEIO' } });
  await b.disparar('install');
  await b.disparar('activate');
  assert.equal(await b.pedir('./'), 'novo:./');
  assert.equal(await b.pedir('js/app.js?v=2'), 'novo:js/app.js', 'ignora o que vem depois do "?"');
  assert.equal((await b.pedir('so-da-alexandria.js')).type, 'error', 'um recurso faltante não recebe HTML');
  assert.equal(await b.pedir('atalho', 'navigate'), 'novo:index.html', 'somente navegações recebem a página inicial');
});

test('com rede, guarda a resposta só no próprio cache', async () => {
  const b = navegador({ 'alexandria-v1': { 'js/app.js': 'ALHEIO' } });
  await b.disparar('install');
  const resp = { ok: true, texto: 'da rede', clone() { return this; } };
  b.estado.rede = () => resp;
  assert.equal(await b.pedir('js/app.js'), resp);
  assert.equal(await b.pedir('../Alexandria/livro.txt'), undefined);
  assert.equal(b.guardados.get(ATUAL).has(new URL('../Alexandria/livro.txt', BASE).href), false);
  assert.equal(b.guardados.get(ATUAL).get(`${BASE}js/app.js`), 'da rede');
  assert.equal(b.guardados.get('alexandria-v1').get(`${BASE}js/app.js`), 'ALHEIO');
});

test('todos os arquivos guardados para uso offline existem', () => {
  const lista = CODIGO.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map((x) => x.slice(1, -1));
  assert.ok(lista.length > 10);
  for (const a of lista) assert.ok(existsSync(new URL(a, RAIZ)), a);
});
