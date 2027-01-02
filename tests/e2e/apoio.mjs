// Apoio dos testes do Ambrosia: aparelhos emulados, versão publicada antiga e dados fictícios.
import { execFileSync } from 'node:child_process';
import { cp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

export const playwright = createRequire(import.meta.url)('playwright');
export const NAVEGADOR = process.env.NAVEGADOR || 'chromium';
export const motor = playwright[NAVEGADOR];
export const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
export const ARQUIVOS_APP = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'data', 'icones', 'renaissance'];

// Emulação: tamanho, toque e densidade. Não substitui o aparelho de verdade.
// Tab S6 Lite: 2000×1200 físicos, densidade 1,5 (medida do renaissance-design).
const tab = { hasTouch: true, isMobile: true, deviceScaleFactor: 1.5, userAgent: playwright.devices['Galaxy Tab S4'].userAgent };
export const APARELHOS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  'iphone-15': { ...playwright.devices['iPhone 15'] },
  'iphone-15-deitado': { ...playwright.devices['iPhone 15 landscape'] },
  'tab-s6-lite': { ...tab, viewport: { width: 800, height: 1334 } },
  'tab-s6-lite-deitado': { ...tab, viewport: { width: 1334, height: 800 } },
};
for (const a of Object.values(APARELHOS)) delete a.defaultBrowserType;

// Última versão publicada com a identidade antiga (v25, merge do PR #31).
export const V25 = 'eaef36c05dcb1a8e4594f7fb2ddb47fde4ed2707';
export async function extrairV25(destino) {
  await mkdir(destino, { recursive: true });
  const pacote = execFileSync('git', ['archive', V25, 'index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'data', 'icones'], { cwd: RAIZ, maxBuffer: 64 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', destino], { input: pacote });
}
export async function instalarAtual(destino) {
  for (const x of ['css', 'js', 'icones']) await rm(join(destino, x), { recursive: true, force: true });
  for (const x of ARQUIVOS_APP) await cp(join(RAIZ, x), join(destino, x), { recursive: true });
}

// Tudo inventado. Roda dentro da página (usa a data do navegador).
export function dadosFicticios() {
  const dia = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const n = Object.fromEntries(['kcal', 'prot', 'carb', 'gord', 'acucar', 'fibra'].map((k, i) => [k, [200, 10, 30, 5, 8, 4][i]]));
  const dias = {};
  for (let i = 1; i <= 20; i++) {
    dias[dia(i)] = {
      tipo: i % 3 ? 'comum' : 'treino', objetivo: i > 10 ? 'manter' : 'perder', itens: { ovo: 1 + (i % 4), 'arroz-branco': 4, 'meu-1': 1 },
      base: { 'meu-1': { id: 'meu-1', nome: 'Bolo fictício', categoria: 'doces', medida: { nome: 'fatia', plural: 'fatias', gramas: 50 }, lista: true, n } },
      agua: 1500 + i * 50, cafeina: [{ id: 'cafe', mg: 90, hora: '16:10' }], checkin: { sono: 6.5, qualidade: 3, energia: 4, foco: 2, humor: 5 },
      ...(i % 3 ? {} : { treino: { modalidade: 'musculacao', intensidade: 'moderada', minutos: 55 } }),
    };
  }
  return {
    versao: 1, perfil: { peso: 71.5, altura: 169, idade: 41, sexo: 'F', rotina: 'empe', objetivo: 'perder', cafeinaAte: 14 }, perfilDefinido: true, tema: 'escuro', dias,
    meus: [{ id: 'meu-1', nome: 'Bolo fictício', categoria: 'doces', medida: { nome: 'fatia', plural: 'fatias', gramas: 50 }, lista: true, n }],
    removidos: ['nescau'], lista: { 'repolho-verde': true, mamao: false }, refeicoes: [{ id: 'ref-1', nome: 'Café fictício', itens: { ovo: 2, 'meu-1': 1 } }],
    pesos: [{ data: dia(21), kg: 72.4 }, { data: dia(8), kg: 72 }, { data: dia(2), kg: 71.5 }],
    exames: [{ k: 'vitD', valor: 21, data: dia(40) }, { k: 'b12', valor: 410, data: dia(40) }], categoriasFechadas: ['hoje:frios'],
    modulos: { receitas: true }, receitas: [{ id: 'rec-1', nome: 'Panqueca fictícia', tipo: 'cafe', tempo: 15, porcoes: 2, preparo: 'Misture.\nDoure.', etiquetas: ['teste'], ingredientes: [{ nome: 'Ovo', alimento: 'ovo', qtd: 2, un: 'medida', gm: 50 }, { nome: 'Canela', qtd: 0, un: 'a gosto' }] }],
    receitasFavoritas: { 'rec-1': true }, despensa: { ovo: true, 'n:canela': true },
    compras: { itens: [{ id: 'c1', nome: 'Detergente', qtd: 2, un: 'un', cat: 'limpeza', ok: false }], historico: [{ id: 'h1', data: dia(5), itens: [{ id: 'c0', nome: 'Ovo', qtd: 12, un: 'un', cat: 'ovos-laticinios', ok: false, alimento: 'ovo' }] }] },
    plano: { dias: { 0: [], 1: ['ref-1'], 2: [], 3: ['ref-1'], 4: [], 5: [], 6: [] }, comprados: {}, precos: { ovo: 0.9 } },
  };
}

// Recarrega depois de a tela assentar. No WebKit do Playwright para Linux, recarregar
// milésimos de segundo após um toque (em qualquer ponto, também na v25) às vezes deixa
// o processo da página parado para sempre: ~11% sem a pausa, 0 em 70 com ela.
export async function recarregar(pagina) {
  await pagina.waitForTimeout(400);
  await pagina.reload();
}
