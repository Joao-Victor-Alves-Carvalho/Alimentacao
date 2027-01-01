// Servidor de arquivos estáticos mínimo (sem dependências) para os testes de tela.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};

export function servir(raiz) {
  const base = resolve(raiz); // sem barra no fim, para a checagem abaixo funcionar
  const servidor = createServer(async (req, res) => {
    try {
      const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const arquivo = normalize(join(base, caminho.endsWith('/') ? `${caminho}index.html` : caminho));
      if (!arquivo.startsWith(base + sep) && arquivo !== base) { res.writeHead(403).end(); return; }
      const corpo = await readFile(arquivo);
      res.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(corpo);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => {
    servidor.listen(0, '127.0.0.1', () => {
      const { port } = servidor.address();
      ok({ url: `http://127.0.0.1:${port}/`, fechar: () => new Promise((f) => servidor.close(f)) });
    });
  });
}
