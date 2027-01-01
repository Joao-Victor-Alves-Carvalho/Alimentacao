// Identidade Ambrosia (renaissance-design v0.2.0) e o que NÃO pode mudar com ela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSAO_APP } from '../js/versao.js';
import { MANIFESTO, integracaoLigada } from '../js/integracao.js';
import { salvar, estadoVazio } from '../js/armazenamento.js';

const RAIZ = new URL('../', import.meta.url);
const ler = (f) => readFileSync(new URL(f, RAIZ));
const html = ler('index.html').toString();
const manifesto = JSON.parse(ler('manifest.webmanifest'));

test('a cópia do Renaissance é a oficial, sem nenhum arquivo editado', () => {
  const trava = JSON.parse(ler('renaissance/renaissance.lock.json'));
  assert.equal(trava.versao, '0.2.0');
  const arquivos = Object.entries(trava.arquivos);
  assert.ok(arquivos.length >= 50);
  for (const [f, hash] of arquivos) {
    const h = createHash('sha256').update(ler(`renaissance/${f}`)).digest('hex');
    assert.ok(JSON.stringify(hash).includes(h), f);
  }
});

test('página e manifesto usam nome, cores e ícones oficiais', () => {
  assert.match(html, /<html lang="pt-BR" data-ren-app="ambrosia">/);
  assert.match(html, /<title>Ambrosia<\/title>/);
  const parcial = JSON.parse(ler('renaissance/marca/manifest.partial.json'));
  assert.equal(manifesto.name, 'Ambrosia');
  assert.equal(manifesto.short_name, 'Ambrosia');
  assert.equal(manifesto.theme_color, parcial.theme_color);
  assert.equal(manifesto.background_color, parcial.background_color);
  assert.deepEqual(manifesto.icons, parcial.icons.map((i) => ({ ...i, src: `renaissance/marca/${i.src}` })));
  // Os caminhos antigos continuam respondendo, já com o ícone novo.
  for (const [velho, novo] of [['icone-192', 'icon-192'], ['icone-512', 'icon-512'], ['icone-32', 'favicon-32'], ['icone-maskable-512', 'maskable-512'], ['apple-touch-icon', 'apple-touch-icon']]) {
    assert.ok(ler(`icones/${velho}.png`).equals(ler(`renaissance/marca/${novo}.png`)), velho);
  }
});

test('nada que identifica a instalação ou os dados mudou', () => {
  assert.equal(manifesto.start_url, './');
  assert.equal(manifesto.scope, './');
  assert.ok(!('id' in manifesto), 'criar um id novo faria o Android tratar como outro app');
  const chaves = [];
  salvar(estadoVazio(), { setItem: (k) => chaves.push(k) });
  assert.deepEqual(chaves, ['alimentacao:v1']);
  assert.match(html, /localStorage\.getItem\('alimentacao:v1'\)/);
});

test('versão da tela e do service worker são a mesma', () => {
  assert.match(ler('sw.js').toString(), new RegExp(`^const VERSAO = 'alimentacao-v${VERSAO_APP}';`, 'm'));
});

test('tudo que a página carrega está no cache offline', () => {
  const lista = new Set(ler('sw.js').toString().match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map((x) => x.slice(1, -1)));
  for (const f of readdirSync(new URL('js/', RAIZ))) assert.ok(lista.has(`js/${f}`), f);
  for (const f of readdirSync(new URL('renaissance/fonts/', RAIZ)).filter((x) => x.endsWith('.woff2'))) assert.ok(lista.has(`renaissance/fonts/${f}`), f);
  for (const [, f] of html.matchAll(/(?:href|src)="([^"#]+)"/g)) assert.ok(lista.has(f) || f === 'manifest.webmanifest' && lista.has(f), f);
  for (const i of manifesto.icons) assert.ok(lista.has(i.src), i.src);
});

test('estilos do app só usam cores do Renaissance', () => {
  const css = ler('css/estilo.css').toString().replace(/linear-gradient\([^;]*;/g, ''); // máscaras usam preto
  assert.deepEqual(css.match(/#[0-9a-f]{3,8}\b(?![^{]*\{)|rgba?\([^)]*\)/gi)?.filter((c) => !/^#(nav|conteudo|acad|aviso)/.test(c)) ?? [], []);
});

test('ponto de integração com o Core está fechado e nada no app conversa para fora', () => {
  assert.deepEqual(MANIFESTO, {
    contract: 'renaissance/1', kind: 'manifest', app: 'ambrosia', name: 'Ambrosia', appVersion: `${VERSAO_APP}.0.0`,
    storage: 'device', ai: 'forbidden', accepts: [], publishes: [],
  });
  assert.equal(integracaoLigada(), false);
  assert.throws(() => { MANIFESTO.publishes.push('x'); });
  const codigo = readdirSync(new URL('js/', RAIZ)).map((f) => ler(`js/${f}`).toString().replace(/^\s*\/\/.*$/gm, '')).join('\n') + ler('sw.js');
  assert.doesNotMatch(codigo, /BroadcastChannel|postMessage|WebSocket|EventSource|sendBeacon|XMLHttpRequest|https?:\/\/(?!www\.w3\.org)/);
  assert.equal(codigo.match(/\bfetch\(/g).length, 2, 'só o arquivo de alimentos e o service worker');
});
