// Service worker: deixa o app abrir sem internet.
// Estratégia: rede primeiro (pega sempre a versão nova) e, sem rede, usa o cache.
// Ao mudar arquivos do app, aumente VERSAO (e o número igual em js/versao.js).
// O app hoje se chama Ambrosia, mas o prefixo "alimentacao-v" não muda: é por ele
// que o app reconhece e limpa só os próprios caches.
const VERSAO = 'alimentacao-v27';
// Os caches são compartilhados por todos os apps da mesma origem (github.io).
// Só são deste app os que têm exatamente este formato, usado desde a v1: nunca
// apague nem leia os outros (ex.: Alexandria).
const CACHE_DESTE_APP = /^alimentacao-v\d+$/;
const ARQUIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/estilo.css',
  'js/app.js',
  'js/calculos.js',
  'js/nutrientes.js',
  'js/armazenamento.js',
  'js/bemestar.js',
  'js/academia.js',
  'js/academia-tela.js',
  'js/treino.js',
  'js/treino-tela.js',
  'js/plano.js',
  'js/cardapios.js',
  'js/compras.js',
  'js/receitas.js',
  'js/cozinha-tela.js',
  'js/versao.js',
  'js/integracao.js',
  'data/alimentos.json',
  'renaissance/css/renaissance.css',
  'renaissance/css/tema.css',
  'renaissance/fonts/hanken-grotesk-latin-ext-wght-normal.woff2',
  'renaissance/fonts/hanken-grotesk-latin-wght-italic.woff2',
  'renaissance/fonts/hanken-grotesk-latin-wght-normal.woff2',
  'renaissance/fonts/ibm-plex-mono-latin-400-normal.woff2',
  'renaissance/fonts/ibm-plex-mono-latin-500-normal.woff2',
  'renaissance/fonts/ibm-plex-mono-latin-ext-400-normal.woff2',
  'renaissance/fonts/marcellus-latin-400-normal.woff2',
  'renaissance/fonts/marcellus-latin-ext-400-normal.woff2',
  'renaissance/marca/favicon.svg',
  'renaissance/marca/favicon-32.png',
  'renaissance/marca/apple-touch-icon.png',
  'renaissance/marca/icon-192.png',
  'renaissance/marca/icon-512.png',
  'renaissance/marca/maskable-192.png',
  'renaissance/marca/maskable-512.png',
  'renaissance/marca/monochrome-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((k) => CACHE_DESTE_APP.test(k) && k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const cache = caches.open(VERSAO);
  const rede = fetch(req);
  // Mantém o worker vivo durante a gravação, inclusive se a aba fechar.
  e.waitUntil(rede.then(async (resp) => {
    if (!resp.ok) return;
    const copia = resp.clone();
    await (await cache).put(req, copia);
  }).catch(() => {}));
  e.respondWith(rede.catch(async () => {
    const c = await cache;
    const salvo = await c.match(req, { ignoreSearch: true });
    return salvo || (req.mode === 'navigate' && await c.match('index.html')) || Response.error();
  }));
});
