// Service worker num navegador de verdade: este app e uma "Alexandria" fictícia
// na mesma origem, em pastas diferentes, como no GitHub Pages.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { servir } from './servidor.mjs';

const playwright = createRequire(import.meta.url)('playwright');
const { devices } = playwright;
const motor = playwright[process.env.NAVEGADOR || 'chromium'];
const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const SW_NOVO = await readFile(join(RAIZ, 'sw.js'), 'utf8');
// Cópia exata da versão publicada com o defeito (apagava os caches de todos).
const SW_V24 = await readFile(new URL('sw-v24.txt', import.meta.url), 'utf8');
const ATUAL = SW_NOVO.match(/^const VERSAO = '([^']+)'/m)[1];
const ALEXANDRIA_SW = `
self.addEventListener('install', (e) => e.waitUntil(caches.open('alexandria-v1').then((c) => c.addAll(['./', 'livro.txt'])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => e.respondWith(fetch(e.request).catch(() => caches.open('alexandria-v1').then((c) => c.match(e.request)).then((r) => r || Response.error()))));`;

let navegador;
before(async () => { navegador = await motor.launch(); });
after(async () => { await navegador?.close(); });

async function preparar(t, sw) {
  const pasta = await mkdtemp(join(tmpdir(), 'origem-'));
  const app = join(pasta, 'Alimentacao');
  await mkdir(join(pasta, 'Alexandria'), { recursive: true });
  for (const x of ['index.html', 'manifest.webmanifest', 'css', 'js', 'data', 'icones', 'renaissance']) await cp(join(RAIZ, x), join(app, x), { recursive: true });
  await writeFile(join(app, 'sw.js'), sw);
  await writeFile(join(pasta, 'Alexandria/index.html'), '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><h1>Alexandria</h1><script>navigator.serviceWorker.register("sw.js")</script>');
  await writeFile(join(pasta, 'Alexandria/livro.txt'), 'texto do livro');
  await writeFile(join(pasta, 'Alexandria/sw.js'), ALEXANDRIA_SW);
  const site = await servir(pasta);
  const ctx = await navegador.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  let noAr = true;
  const derrubar = async () => { if (noAr) { noAr = false; await site.fechar(); } };
  t.after(async () => { await ctx.close(); await derrubar(); await rm(pasta, { recursive: true, force: true }); });
  return { ctx, derrubar, url: site.url, publicar: (codigo) => writeFile(join(app, 'sw.js'), codigo) };
}
async function abrirControlada(ctx, url) {
  const p = await ctx.newPage();
  await p.goto(url);
  await p.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  return p;
}
// Nome → conteúdo de todos os caches da origem, menos os deste app.
const alheios = (p) => p.evaluate(async () => {
  const r = {};
  for (const n of (await caches.keys()).filter((k) => !/^alimentacao-v\d+$/.test(k)).sort()) {
    const c = await caches.open(n);
    r[n] = await Promise.all((await c.keys()).map(async (q) => [q.url, await (await c.match(q)).text()]));
  }
  return r;
});
const nossos = (p) => p.evaluate(async () => (await caches.keys()).filter((k) => /^alimentacao-v\d+$/.test(k)));
const semear = (p) => p.evaluate(async (pagina) => {
  for (const n of ['renaissance-shell-v3', 'alimentacao-vegana-v1']) await (await caches.open(n)).put(pagina, new Response(`página de ${n}`));
}, new URL('../Alimentacao/', p.url()).href);

async function conferirOffline({ ctx, derrubar, url }) {
  await derrubar();
  await assert.rejects(fetch(url), 'o servidor está mesmo fora do ar');
  const p = await ctx.newPage();
  await p.goto(`${url}Alimentacao/`);
  await p.waitForSelector('.item');
  await p.click('#nav [data-aba=alimentos]');
  await p.waitForSelector('[data-acao=alim-vista]');
  const a = await ctx.newPage();
  await a.goto(`${url}Alexandria/`);
  assert.equal(await a.innerText('h1'), 'Alexandria');
  assert.equal(await a.evaluate(() => fetch('livro.txt').then((r) => r.text())), 'texto do livro');
  return p;
}

test('instalação nova: a Alexandria e os outros caches ficam intactos e os dois apps abrem sem internet', async (t) => {
  const amb = await preparar(t, SW_NOVO);
  const a = await abrirControlada(amb.ctx, `${amb.url}Alexandria/`);
  await semear(a);
  const antes = await alheios(a);
  assert.deepEqual(Object.keys(antes), ['alexandria-v1', 'alimentacao-vegana-v1', 'renaissance-shell-v3']);
  const p = await abrirControlada(amb.ctx, `${amb.url}Alimentacao/`);
  assert.deepEqual(await alheios(a), antes);
  assert.deepEqual(await nossos(p), [ATUAL]);
  await conferirOffline(amb);
});

test('atualização da v24 instalada: recebe a correção, preserva os dados do aparelho e os outros apps', async (t) => {
  const amb = await preparar(t, SW_V24);
  const p = await abrirControlada(amb.ctx, `${amb.url}Alimentacao/`);
  assert.deepEqual(await nossos(p), ['alimentacao-v24']);
  await p.click('[data-acao=mais][data-id=ovo]');
  await p.click('[data-acao=mais][data-id=ovo]');
  await p.evaluate(() => localStorage.setItem('alexandria:estante', 'meus livros'));
  const dados = await p.evaluate(() => JSON.stringify(localStorage));
  const a = await abrirControlada(amb.ctx, `${amb.url}Alexandria/`);
  await semear(a);
  const antes = await alheios(a);

  await amb.publicar(SW_NOVO);
  await p.evaluate(async () => {
    const trocou = new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    await (await navigator.serviceWorker.getRegistration()).update();
    await trocou;
  });
  await p.waitForFunction(() => navigator.serviceWorker.controller.state === 'activated');
  assert.deepEqual(await nossos(p), [ATUAL], 'sai só a nossa versão antiga');
  assert.deepEqual(await alheios(a), antes);
  assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), dados, 'localStorage idêntico');

  const off = await conferirOffline(amb);
  await off.click('#nav [data-aba=hoje]');
  assert.equal(await off.inputValue('[data-qtd=ovo]'), '2', 'registro continua lá, sem internet');
});

test('controle: com a v24 o defeito aparece (a instalação apaga o cache da Alexandria)', async (t) => {
  const amb = await preparar(t, SW_V24);
  const a = await abrirControlada(amb.ctx, `${amb.url}Alexandria/`);
  await abrirControlada(amb.ctx, `${amb.url}Alimentacao/`);
  assert.deepEqual(await alheios(a), {});
});
