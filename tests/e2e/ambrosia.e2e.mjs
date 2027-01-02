// Passagem da v25 publicada (Alimentação) para o Ambrosia, e o que há de novo.
// Dados fictícios. Roda no Chromium e, com NAVEGADOR=webkit, no motor do Safari.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { VERSAO_APP } from '../../js/versao.js';
import { servir } from './servidor.mjs';
import { APARELHOS, NAVEGADOR, RAIZ, dadosFicticios, extrairV25, instalarAtual, motor, recarregar } from './apoio.mjs';

const CHAVE = 'alimentacao:v1';
let navegador;
let site;
before(async () => { navegador = await motor.launch(); site = await servir(RAIZ); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const ler = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), CHAVE);
const aba = (p, nome) => p.click(`#nav [data-aba=${nome}]`);
const vista = async (p, v) => { await aba(p, 'alimentos'); await p.click(`[data-acao=alim-vista][data-v=${v}]`); };
const controlada = (p) => p.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
const semSobra = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// 44 px no toque; 36 px com mouse (manual do Renaissance).
const pequenos = (p, min = 43.5) => p.$$eval('#conteudo button, #conteudo select, #conteudo summary, #conteudo label.escolha, #nav button', (els, min) => els
  .map((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.width < min || r.height < min) ? `${e.className} ${e.textContent.trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}` : null; }).filter(Boolean), min);
async function abrir(aparelho = 'iphone-15', opcoes = {}) {
  const ctx = await navegador.newContext({ ...APARELHOS[aparelho], deviceScaleFactor: 1, serviceWorkers: 'block', ...opcoes });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  await p.goto(site.url);
  await p.waitForSelector('.item');
  return { p, ctx, erros };
}
async function semear(p) {
  await p.evaluate(([k, e]) => localStorage.setItem(k, JSON.stringify(e)), [CHAVE, await p.evaluate(dadosFicticios)]);
  await recarregar(p);
  await p.waitForSelector('.item');
}

test('v25 publicada → Ambrosia: mesmos registros, backup nos dois sentidos, offline e volta', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'ambrosia-'));
  const app = join(pasta, 'Alimentacao');
  await extrairV25(app);
  const origem = await servir(pasta);
  const ctx = await navegador.newContext({ ...APARELHOS['iphone-15'], deviceScaleFactor: 1, acceptDownloads: true });
  let noAr = true;
  t.after(async () => { await ctx.close(); if (noAr) await origem.fechar(); await rm(pasta, { recursive: true, force: true }); });
  const url = `${origem.url}Alimentacao/`;
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(url);
  await controlada(p);
  assert.equal(await p.title(), 'Alimentação');
  await semear(p);
  // Usa a v25 de verdade: registra, bebe água e exporta.
  await p.click('[data-acao=mais][data-id=ovo]');
  await p.click('[data-acao=agua][data-ml="500"]');
  const kcalDe = (pg) => pg.$eval('.kcal-num', (e) => e.textContent.replace(/\s+/g, ' ').trim());
  const kcalV25 = await kcalDe(p);
  await aba(p, 'perfil');
  const baixar = async (pg) => { const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-acao=exportar]')]); return { nome: d.suggestedFilename(), texto: await readFile(await d.path(), 'utf8') }; };
  const backupV25 = await baixar(p);
  assert.match(backupV25.nome, /^alimentacao-backup-/);
  const antes = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  const estadoV25 = await ler(p);

  // Publica o Ambrosia no mesmo endereço, com o app aberto e um texto pela metade.
  await aba(p, 'hoje');
  await p.fill('#busca-alimento', 'batat');
  await instalarAtual(app);
  await p.evaluate(async () => {
    const trocou = new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    await (await navigator.serviceWorker.getRegistration()).update();
    await trocou;
  });
  await controlada(p);
  assert.equal(await p.inputValue('#busca-alimento'), 'batat', 'não recarrega sozinho');
  assert.deepEqual(await p.evaluate(() => caches.keys()), [`alimentacao-v${VERSAO_APP}`]);
  await recarregar(p);
  await p.waitForSelector('.item');
  assert.equal(await p.title(), 'Ambrosia');
  assert.equal(await p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), antes, 'armazenamento idêntico byte a byte');
  assert.equal(await p.evaluate(() => document.documentElement.dataset.renTheme), 'dark', 'tema escolhido mantido');
  assert.equal(await p.inputValue('[data-qtd=ovo]'), '1');
  assert.equal(await kcalDe(p), kcalV25, 'mesmas calorias e mesma estimativa do dia');

  // Cada área mostra os dados antigos.
  const texto = () => p.innerText('#conteudo');
  assert.match(await texto(), /Café fictício/);
  await aba(p, 'historico');
  assert.match(await texto(), /71,5 kg/);
  await p.click('[data-acao=abrir-dia] >> nth=3');
  assert.match(await texto(), /Há 3 dias[\s\S]*Bolo fictício/);
  await aba(p, 'perfil');
  assert.equal(await p.inputValue('[data-perfil=altura]'), '169');
  assert.match(await texto(), /Vitamina D[\s\S]*21 ng\/mL/);
  assert.doesNotMatch(await p.innerText('.cartao:has(#form-exame)'), /baixo\b(?! e não)|referência:/i);
  await vista(p, 'receitas');
  await p.click('[data-acao=receita-abrir]:has-text("Panqueca fictícia")');
  assert.match(await texto(), /Misture/);
  await p.click('[data-acao=receita-fechar]');
  await vista(p, 'plano');
  assert.match(await p.innerText('.plano-semana'), /Café fictício/);
  await vista(p, 'compras');
  assert.match(await texto(), /Detergente/);
  await p.click('[data-acao=hist-abrir]');
  assert.equal(await p.locator('.historico-compra').count(), 1);

  // Usa algo novo, exporta do Ambrosia e compara: nada antigo mudou.
  await p.fill('#compra-nome', 'Sal');
  await p.press('#compra-nome', 'Enter');
  await p.waitForSelector('.compra-linha:has-text("Sal")');
  await p.click('[data-acao=listas-abrir]');
  await p.fill('#form-lista [name=nome]', 'Modelo fictício');
  await p.click('#form-lista button');
  await aba(p, 'perfil');
  const backupNovo = await baixar(p);
  assert.match(backupNovo.nome, /^ambrosia-backup-/);
  const novo = JSON.parse(backupNovo.texto);
  for (const k of Object.keys(estadoV25)) if (k !== 'compras') assert.deepEqual(novo[k], estadoV25[k], k);
  assert.deepEqual(novo.compras.historico, estadoV25.compras.historico);
  assert.deepEqual(novo, await ler(p), 'o backup leva tudo');

  // Importar num aparelho vazio: primeiro o arquivo da v25, depois o do Ambrosia.
  const ctx2 = await navegador.newContext({ ...APARELHOS['iphone-15'], deviceScaleFactor: 1 });
  const q = await ctx2.newPage();
  const avisos = [];
  q.on('dialog', (d) => { avisos.push(d.message()); d.accept(); });
  await q.goto(url);
  await q.waitForSelector('.item');
  const importar = async (nome, conteudo) => {
    await q.setInputFiles('#arquivo-backup', { name: nome, mimeType: 'application/json', buffer: Buffer.from(conteudo) });
    await q.waitForFunction(() => !document.getElementById('arquivo-backup').value);
  };
  await importar('velho.json', backupV25.texto);
  const importado = await ler(q);
  for (const k of Object.keys(estadoV25)) assert.deepEqual(importado[k], estadoV25[k], k);
  await importar('ruim.json', '{"x":1}');
  assert.match(avisos.at(-1), /não é um backup/);
  assert.deepEqual(await ler(q), importado, 'arquivo inválido não mexe em nada');
  await q.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = setItem;
      throw new DOMException('Espaço fictício esgotado', 'QuotaExceededError');
    };
  });
  await importar('sem-espaco.json', backupNovo.texto);
  assert.match(avisos.at(-1), /Não foi possível salvar o backup/);
  assert.deepEqual(await ler(q), importado, 'falha ao gravar mantém o backup anterior');
  await aba(q, 'alimentos');
  await q.click('[data-acao=alim-vista][data-v=compras]');
  assert.doesNotMatch(await q.innerText('#conteudo'), /Modelo fictício|\bSal\b/);
  await importar('novo.json', backupNovo.texto);
  assert.deepEqual(await ler(q), novo, 'ida e volta idêntica');
  await ctx2.close();

  // Sem internet: abre, mostra a marca e registra.
  await origem.fechar(); noAr = false;
  await assert.rejects(fetch(url));
  const off = await ctx.newPage();
  await off.goto(url);
  await off.waitForSelector('.item');
  await off.evaluate(() => document.fonts.load('20px Marcellus'));
  assert.ok(await off.evaluate(() => [...document.fonts].some((f) => f.family.includes('Marcellus') && f.status === 'loaded')), 'fonte vem do cache');
  await off.click('[data-acao=mais][data-id=ovo]');
  await recarregar(off);
  await off.waitForSelector('.item');
  assert.equal(await off.inputValue('[data-qtd=ovo]'), '2');
  assert.deepEqual(erros, []);
});

test('volta atrás: a v25 abre os dados já usados pelo Ambrosia', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'volta-'));
  await extrairV25(pasta);
  const origem = await servir(pasta);
  const ctx = await navegador.newContext({ ...APARELHOS['iphone-15'], deviceScaleFactor: 1, serviceWorkers: 'block' });
  t.after(async () => { await ctx.close(); await origem.fechar(); await rm(pasta, { recursive: true, force: true }); });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(origem.url);
  await p.waitForSelector('.item');
  await semear(p);
  const e = await ler(p);
  Object.assign(e, { preferidos: ['zn'], lembretePeso: false, despensa: { ...e.despensa, 'n:curry': 'curry' } });
  e.compras.habituais = [{ id: 'x', nome: 'Sal', qtd: null, un: 'un', cat: 'temperos', ok: false }];
  e.compras.listas = [{ id: 'l', nome: 'Mês', itens: e.compras.itens }];
  Object.values(e.dias)[0].receitas = [{ id: 'rr1', receita: 'rec-1', nome: 'Panqueca fictícia', porcoes: 1, itens: { ovo: 1 }, kcal: 78 }];
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [CHAVE, e]);
  await recarregar(p);
  await p.waitForSelector('.item');
  for (const a of ['hoje', 'analise', 'historico', 'perfil']) await aba(p, a);
  for (const v of ['receitas', 'plano', 'compras']) await vista(p, v);
  assert.match(await p.innerText('#conteudo'), /Detergente/);
  await p.click('#nav [data-aba=hoje]');
  await p.click('[data-acao=mais][data-id=ovo]');
  const depois = await ler(p);
  assert.deepEqual([depois.preferidos, depois.compras.listas.length], [['zn'], 1], 'a v25 preserva o que não conhece');
  assert.deepEqual(erros, []);
});

test('versão mais nova com o app aberto: avisa, não recarrega sozinho e guarda o texto', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'nova-'));
  await instalarAtual(pasta);
  const origem = await servir(pasta);
  const ctx = await navegador.newContext({ ...APARELHOS['iphone-15'], deviceScaleFactor: 1 });
  t.after(async () => { await ctx.close(); await origem.fechar(); await rm(pasta, { recursive: true, force: true }); });
  const p = await ctx.newPage();
  await p.goto(origem.url);
  await controlada(p);
  assert.ok(await p.locator('#aviso-versao').isHidden(), 'primeira instalação não avisa nada');
  await p.fill('#busca-alimento', 'batat');
  const sw = await readFile(join(pasta, 'sw.js'), 'utf8');
  await writeFile(join(pasta, 'sw.js'), sw.replace(/alimentacao-v\d+'/, "alimentacao-v9999'"));
  await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await p.locator('#aviso-versao').waitFor({ state: 'visible' });
  assert.equal(await p.inputValue('#busca-alimento'), 'batat');
  await Promise.all([p.waitForEvent('load'), p.click('[data-acao=atualizar]')]);
  await p.waitForSelector('.item');
});

for (const aparelho of Object.keys(APARELHOS)) {
  for (const tema of ['light', 'dark']) {
    test(`${aparelho}, tema ${tema === 'light' ? 'claro' : 'escuro'}: todas as telas abrem, cabem e a navegação fica no lugar`, async () => {
      const { p, ctx, erros } = await abrir(aparelho, { colorScheme: tema });
      await semear(p);
      // Os dados fictícios pedem tema escuro; aqui vale o do sistema.
      await aba(p, 'perfil');
      await p.click('[data-acao=tema][data-v=sistema]');
      assert.equal(await p.getAttribute('html', 'data-ren-theme'), null);
      assert.equal(await p.evaluate(() => getComputedStyle(document.body).backgroundColor), tema === 'light' ? 'rgb(250, 246, 237)' : 'rgb(23, 24, 26)');
      const { width, height } = APARELHOS[aparelho].viewport;
      const nav = await p.locator('#nav').boundingBox();
      if (width < 600) assert.ok(nav.y + nav.height >= height - 1 && nav.width === width, 'barra inferior');
      else assert.ok(nav.x === 0 && nav.height >= height - 1 && Math.round(nav.width) === (width < 1024 ? 88 : 248), `barra lateral ${JSON.stringify(nav)}`);
      // Os nomes da navegação não se encostam e a marca cabe no lugar dela.
      const sobras = await p.$$eval('#nav .ren-nav__item', (els) => els.map((e) => e.getBoundingClientRect().width - e.querySelector('span').getBoundingClientRect().width));
      assert.ok(Math.min(...sobras) >= 2, `rótulos apertados: ${sobras.map(Math.round)}`);
      if (width >= 600) assert.ok((await p.locator('#nav .ren-symbol').boundingBox()).width <= 48);
      const conferir = async (onde) => {
        assert.ok(await semSobra(p) <= 0, `${onde}: rola para o lado (${await semSobra(p)} px)`);
        assert.deepEqual(await pequenos(p, aparelho === 'desktop' ? 35.5 : 43.5), [], `${onde}: alvo menor que 44 px`);
      };
      for (const a of ['hoje', 'analise', 'historico', 'academia', 'perfil']) { await aba(p, a); await conferir(a); }
      for (const v of ['cardapio', 'receitas', 'plano', 'compras']) { await vista(p, v); await conferir(v); }
      await p.click('[data-acao=hab-abrir]');
      await p.click('[data-acao=listas-abrir]');
      await conferir('compras aberta');
      await vista(p, 'receitas');
      await p.click('[data-acao=receita-abrir]:has-text("Panqueca fictícia")');
      await p.click('[data-acao=receita-comi]');
      await conferir('receita');
      // O fim da tela não fica escondido atrás da barra.
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
      if (width < 600) {
        const fim = await p.evaluate(() => document.querySelector('.tela').getBoundingClientRect().bottom);
        assert.ok(fim <= nav.y, 'conteúdo termina antes da barra');
      }
      assert.ok(await p.evaluate(() => document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')))).then((l) => l.includes('Marcellus') && l.includes('Hanken Grotesk')), 'fontes da marca carregadas');
      assert.deepEqual(erros, []);
      await ctx.close();
    });
  }
}

test('compras: itens habituais e listas salvas', async () => {
  const { p, ctx, erros } = await abrir();
  await vista(p, 'compras');
  const por = async (nome, qtd) => { await p.fill('#compra-nome', nome); if (qtd) await p.fill('#form-compra [name=qtd]', qtd); await p.press('#compra-nome', 'Enter'); await p.waitForSelector(`.compra-linha:has-text("${nome}")`); };
  await por('Ovo', '12');
  await por('Papel toalha', '2');
  await p.click('[aria-label="Editar Ovo"]');
  await p.check('#form-item [name=habitual]');
  await p.click('#form-item button[type=submit]');
  await p.click('[data-acao=listas-abrir]');
  await p.fill('#form-lista [name=nome]', 'Semana');
  await p.click('#form-lista button');
  await p.click('[data-acao=compras-limpar]');
  assert.equal(await p.locator('.compra-linha').count(), 0);
  await p.click('[data-acao=hab-abrir]');
  await p.click('[data-acao=hab-usar]:has-text("Ovo")');
  assert.match(await p.innerText('.compra-linha'), /Ovo[\s\S]*12 un/);
  assert.ok(await p.locator('[data-acao=hab-usar]').isDisabled(), 'já está na lista');
  await p.click('.historico-compra summary:has-text("Semana")');
  await p.click('[data-acao=lista-usar]');
  assert.equal(await p.locator('.compra-linha').count(), 2);
  assert.match(await p.innerText('.compra-linha:has-text("Ovo")'), /12 un/, 'não dobra');
  // Concluir só marca a despensa se a pessoa quiser.
  await p.check('.compra-linha:has-text("Ovo") input');
  await p.click('[data-acao=compras-concluir]');
  assert.deepEqual((await ler(p)).despensa, {});
  await p.click('[data-acao=comprados-casa]');
  assert.deepEqual(Object.keys((await ler(p)).despensa), ['ovo']);
  await p.click('[data-acao=hab-editar]');
  await p.click('[data-acao=hab-tirar]');
  assert.deepEqual((await ler(p)).compras.habituais, []);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('receitas: lista de compras de várias, sem o que tem em casa; registro com confirmação e desfazer', async () => {
  const { p, ctx, erros } = await abrir();
  await vista(p, 'receitas');
  await p.click('[data-acao=despensa-abrir]');
  await p.fill('#despensa-nome', 'Ovo');
  await p.press('#despensa-nome', 'Enter');
  await p.fill('#despensa-nome', 'Curry fictício');
  await p.press('#despensa-nome', 'Enter');
  await p.waitForSelector('[data-acao=despensa]:text-is("Curry fictício")');
  await p.click('[data-acao=despensa-abrir]');
  await p.click('[data-acao=varias-abrir]');
  await p.check('[data-varias=pronto-crepioca]');
  await p.check('[data-varias=pronto-overnight-oats]');
  await p.click('[data-acao=varias-rever]');
  assert.match(await p.innerText('#conteudo'), /Você já tem: ovo/);
  assert.equal((await ler(p)).compras?.itens?.length ?? 0, 0, 'ainda não foi nada para a lista');
  await p.click('[data-acao=varias-passo][data-id=pronto-crepioca][data-d="1"]');
  await p.uncheck('[data-gerar=chia]');
  const quantos = await p.locator('[data-gerar]:checked').count();
  await p.click('[data-acao=varias-por]');
  assert.equal(await p.locator('.compra-linha').count(), quantos);
  const lista = await p.innerText('#conteudo');
  assert.match(lista, /tapioca/i);
  assert.doesNotMatch(lista, /Chia/);
  // Registrar: cancelar não muda nada; confirmar soma e identifica; desfazer devolve.
  await vista(p, 'receitas');
  await p.click('[data-acao=receita-abrir][data-id=pronto-crepioca]');
  await p.click('[data-acao=receita-comi]');
  assert.match(await p.innerText('.confirmar'), /Valores estimados/);
  await p.click('[data-acao=receita-nao]');
  assert.deepEqual((await ler(p)).dias, {});
  await p.click('[data-acao=receita-comi]');
  await p.click('[data-acao=receita-confirmar]');
  await aba(p, 'hoje');
  assert.match(await p.innerText('.cartao:has-text("Receitas registradas")'), /valores estimados[\s\S]*Crepioca[\s\S]*≈/i);
  await p.click('[data-acao=mais][data-id=ovo]');
  await p.click('[data-acao=receita-desfazer]');
  assert.equal(await p.inputValue('[data-qtd=ovo]'), '1', 'sobra só o que foi marcado à parte');
  assert.equal(await p.locator('.cartao:has-text("Receitas registradas")').count(), 0);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('corrigir a quantidade da receita e desfazer preserva o que foi anotado depois', async (t) => {
  const { p, ctx } = await abrir();
  t.after(() => ctx.close());
  await vista(p, 'receitas');
  await p.click('[data-acao=receita-abrir][data-id=pronto-crepioca]');
  await p.click('[data-acao=receita-comi]');
  await p.click('[data-acao=receita-confirmar]');
  await aba(p, 'hoje');
  const ovo = p.locator('[data-qtd=ovo]');
  await ovo.fill('0,5');
  await ovo.press('Enter');
  assert.equal(await ovo.inputValue(), '0,5');
  assert.match(await p.innerText('.registrada'), /quantidade ajustada/);
  await p.click('[data-acao=mais][data-id=ovo]');
  await p.click('[data-acao=receita-desfazer]');
  assert.equal(await ovo.inputValue(), '1');
});

test('saúde: exame só fica guardado, suplemento não é sugerido e lembrete pode ser desligado', async () => {
  const { p, ctx, erros } = await abrir();
  await semear(p);
  await p.evaluate(([k]) => { const e = JSON.parse(localStorage.getItem(k)); e.pesos = [{ data: '2020-01-01', kg: 70 }]; localStorage.setItem(k, JSON.stringify(e)); }, [CHAVE]);
  await recarregar(p);
  await p.click('[data-acao=lembrete-peso]');
  assert.equal(await p.locator('#peso-hoje').count(), 0);
  assert.equal((await ler(p)).lembretePeso, false);
  await aba(p, 'analise');
  const t = await p.innerText('#conteudo');
  assert.doesNotMatch(t, /exames? mostra|c[áa]psula|Creatina\s*·/i);
  assert.match(t, /Nada registrado neste dia/);
  await aba(p, 'perfil');
  await p.click('[data-acao=pref-abrir]');
  await p.click('[data-acao=preferido][data-k=zn]');
  await aba(p, 'analise');
  assert.match(await p.innerText('.sug >> nth=0'), /Zinco[\s\S]*escolhido/);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test(`motor usado: ${NAVEGADOR}`, () => { assert.equal(navegador.browserType().name(), NAVEGADOR); });
