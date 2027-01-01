// Testes de tela: abrem o app simulando um iPhone e usam como o João usa.
// Rodam no CI (workflow "testes") e localmente com `npm run e2e` (precisa do Playwright),
// no Chromium e, com NAVEGADOR=webkit, no WebKit (o motor do Safari).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { servir } from './servidor.mjs';
import { recarregar } from './apoio.mjs';

// require (e não import) para achar o Playwright instalado globalmente ou em node_modules.
const playwright = createRequire(import.meta.url)('playwright');
const { devices } = playwright;
const motor = playwright[process.env.NAVEGADOR || 'chromium'];

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const ABAS = ['hoje', 'analise', 'historico', 'alimentos', 'academia', 'perfil'];
let navegador;
let site;

before(async () => {
  site = await servir(RAIZ);
  navegador = await motor.launch();
});
after(async () => {
  await navegador?.close();
  await site?.fechar();
});

// Abre o app num "iPhone" novo (dados zerados) e junta os erros da página.
async function abrir({ tema = 'light', relogio } = {}) {
  const ctx = await navegador.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, colorScheme: tema, serviceWorkers: 'block' });
  if (relogio) await ctx.clock.install({ time: relogio });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await p.goto(site.url);
  await p.waitForSelector('.item');
  return { p, ctx, erros };
}
const aba = (p, nome) => p.click(`#nav [data-aba=${nome}]`);

// Alvos de toque menores que 44 px (campos de digitar ficam dentro de rótulos maiores).
const alvosPequenos = (p) => p.$$eval('#conteudo button, #conteudo select, #conteudo summary, #nav button', (els) => els
  .map((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.width < 43.5 || r.height < 43.5) ? `${e.className || e.tagName} ${Math.round(r.width)}x${Math.round(r.height)}` : null; })
  .filter(Boolean));

for (const tema of ['light', 'dark']) {
  test(`todas as abas abrem sem erro e cabem no celular (tema ${tema === 'light' ? 'claro' : 'escuro'})`, async () => {
    const { p, ctx, erros } = await abrir({ tema });
    for (const nome of ABAS) {
      await aba(p, nome);
      assert.equal(await p.locator('#nav [aria-current="page"]').getAttribute('data-aba'), nome);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, `${nome}: tela mais larga que o celular`);
      assert.deepEqual(await alvosPequenos(p), [], `${nome}: botões menores que 44 px`);
    }
    assert.deepEqual(erros, []);
    await ctx.close();
  });
}

test('registrar alimento soma calorias e continua salvo depois de reabrir', async () => {
  const { p, ctx, erros } = await abrir();
  const kcal = async () => Number((await p.locator('.kcal-num').first().innerText()).split('/')[0].replace(/\D/g, ''));
  const antes = await kcal();
  await p.click('[data-acao=mais][data-id=ovo]');
  await p.click('[data-acao=mais][data-id=ovo]');
  const depois = await kcal();
  assert.ok(depois > antes, `calorias não subiram (${antes} → ${depois})`);
  await recarregar(p);
  await p.waitForSelector('.item');
  assert.equal(await kcal(), depois);
  assert.equal(await p.inputValue('[data-qtd=ovo]'), '2');
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('busca encontra alimento que está fora da lista rápida, sem acento', async () => {
  const { p, ctx, erros } = await abrir();
  await p.fill('#busca-alimento', 'repolho verde');
  await p.waitForSelector('[data-qtd="repolho-verde"]');
  await p.fill('#busca-alimento', 'acucar');
  await p.fill('#busca-alimento', 'feijao preto');
  await p.waitForSelector('[data-qtd="feijao-preto"]');
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('temporizador: janela pelo "+", atalho inicia, aviso de fim e Parar', async () => {
  const { p, ctx, erros } = await abrir({ relogio: new Date(2026, 11, 10, 9, 0, 0) });
  await aba(p, 'academia');
  await p.click('[data-acao=acad-aba][data-v=temporizadores]');
  assert.equal(await p.locator('.folha').count(), 0, 'a janela de novo temporizador não deve aparecer sozinha');
  await p.click('.barra-topo [data-acao=acad-novo]');
  await p.waitForSelector('.folha');
  await p.click('.atalho >> nth=0'); // 45 s
  assert.equal(await p.locator('.folha').count(), 0, 'a janela deve sumir ao iniciar');
  assert.equal(await p.locator('.linha-timer').count(), 1);
  await p.clock.fastForward(46000);
  await p.waitForSelector('.alerta-tela');
  assert.match(await p.locator('.alerta-tela').innerText(), /Tempo esgotado/);
  await p.click('.alerta-tela [data-acao=acad-parar]');
  assert.equal(await p.locator('.alerta-tela').count(), 0);
  assert.equal(await p.locator('.linha-timer').count(), 0);
  assert.equal(await p.locator('.linha-recente').count(), 1, 'o timer iniciado vai para os Recentes');
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('cronômetro marca voltas e destaca a mais rápida e a mais lenta', async () => {
  const { p, ctx, erros } = await abrir({ relogio: new Date(2026, 11, 10, 9, 0, 0) });
  await aba(p, 'academia');
  await p.click('[data-acao=acad-aba][data-v=cronometro]');
  await p.click('[data-acao=acad-crono]');
  for (const ms of [5000, 3000, 7000]) { await p.clock.fastForward(ms); await p.click('[data-acao=acad-volta]'); }
  await p.click('[data-acao=acad-crono]');
  assert.equal(await p.locator('.volta-melhor').count(), 1);
  assert.equal(await p.locator('.volta-pior').count(), 1);
  assert.match(await p.locator('.volta-melhor').innerText(), /Volta 2/);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('alarme criado aparece na lista e pode ser desligado', async () => {
  const { p, ctx, erros } = await abrir({ relogio: new Date(2026, 11, 10, 9, 0, 0) });
  await aba(p, 'academia');
  await p.click('[data-acao=acad-aba][data-v=alarmes]');
  await p.click('.barra-topo [data-acao=acad-alarme-novo]');
  await p.fill('#form-alarme input[name=hora]', '18:30');
  await p.fill('#form-alarme input[name=rotulo]', 'Treino');
  await p.click('#form-alarme button[type=submit]');
  assert.match(await p.locator('.linha-alarme').innerText(), /18:30[\s\S]*Treino/);
  await p.click('.interruptor');
  assert.equal(await p.getAttribute('.interruptor', 'aria-checked'), 'false');
  assert.deepEqual(erros, []);
  await ctx.close();
});

for (const tema of ['light', 'dark']) {
  test(`treino: séries, descanso automático, recorde, histórico e dia de treino (tema ${tema === 'light' ? 'claro' : 'escuro'})`, async () => {
    const { p, ctx, erros } = await abrir({ tema, relogio: new Date(2026, 11, 10, 18, 0, 0) });
    p.on('dialog', (d) => d.accept());
    const cabe = async (onde) => {
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, `${onde}: tela mais larga que o celular`);
      assert.deepEqual(await alvosPequenos(p), [], `${onde}: botões menores que 44 px`);
    };
    await aba(p, 'academia');
    await p.click('[data-acao=acad-aba][data-v=treino]');
    await cabe('treino vazio');
    await p.click('[data-acao=treino-comecar]');
    await p.fill('[data-treino=novo]', 'Supino reto');
    await p.click('[data-acao=treino-ex-novo]');
    await p.fill('[data-treino=carga]', '60');
    await p.fill('[data-treino=reps]', '10');
    await p.click('[data-acao=treino-serie]');
    assert.equal(await p.locator('.treino-ex .serie').count(), 1);
    assert.match(await p.locator('.descanso-faixa').innerText(), /01:30/, 'o descanso começa sozinho');
    // A próxima série já vem preenchida com a anterior.
    assert.equal(await p.inputValue('[data-treino=carga]'), '60');
    await p.fill('[data-treino=carga]', '65,5');
    await p.fill('[data-treino=reps]', '8');
    await p.click('[data-acao=treino-serie]');
    assert.match(await p.locator('.treino-ex').innerText(), /65,5 kg × 8[\s\S]*recorde/);
    assert.equal(await p.locator('.linha-timer, .descanso-faixa').count(), 1, 'só um descanso por vez');
    await cabe('treino em andamento');
    await p.clock.fastForward(40 * 60 * 1000);
    await p.click('[data-acao=treino-terminar]');
    // O aviso de fim do descanso pode estar na tela: fecha.
    if (await p.locator('.alerta-tela').count()) await p.click('.alerta-tela [data-acao=acad-parar]');
    assert.match(await p.locator('.faixa-ok').innerText(), /2 séries/);
    assert.match(await p.locator('.linha-treino >> nth=0').innerText(), /Supino reto[\s\S]*65,5 kg × 8/);
    await p.click('.linha-treino >> nth=0');
    assert.match(await p.locator('.stats').innerText(), /65,5 kg/);
    await cabe('evolução do exercício');
    // Depois de reabrir, o histórico continua e o Hoje virou dia de treino.
    await recarregar(p);
    await p.waitForSelector('.item');
    assert.equal(await p.getAttribute('[data-acao=tipo][data-tipo=treino]', 'aria-pressed'), 'true');
    await aba(p, 'academia');
    assert.equal(await p.locator('.linha-treino').count(), 2, '1 exercício e 1 treino anterior');
    assert.deepEqual(erros, []);
    await ctx.close();
  });
}

for (const tema of ['light', 'dark']) {
  test(`plano da semana: refeição em todos os dias, lista de compras com preço e "+ Plano de hoje" (tema ${tema === 'light' ? 'claro' : 'escuro'})`, async () => {
    const { p, ctx, erros } = await abrir({ tema, relogio: new Date(2026, 11, 10, 8, 0, 0) });
    const cabe = async (onde) => {
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, `${onde}: tela mais larga que o celular`);
      assert.deepEqual(await alvosPequenos(p), [], `${onde}: botões menores que 44 px`);
    };
    // Salva "Café" com 2 ovos.
    await p.click('[data-acao=mais][data-id=ovo]');
    await p.click('[data-acao=mais][data-id=ovo]');
    await p.click('[data-acao=refeicao-salvar]');
    await p.fill('#form-refeicao input[name=nome]', 'Café');
    await p.click('#form-refeicao button[type=submit]');
    // Plano: Café na quinta (hoje) e copiado para a semana.
    await aba(p, 'alimentos');
    await p.click('[data-acao=alim-vista][data-v=plano]');
    assert.equal(await p.getAttribute('[data-acao=plano-dia][data-v="4"]', 'aria-pressed'), 'true', 'abre no dia de hoje');
    await p.click('[data-acao=plano-ref]');
    await p.click('[data-acao=plano-copiar]');
    assert.equal(await p.locator('.plano-linha:has-text("Café")').count(), 7);
    assert.match(await p.locator('.compra').innerText(), /Ovo cozido[\s\S]*14 unid\./);
    await p.fill('[data-preco=ovo]', '0,80');
    await p.press('[data-preco=ovo]', 'Enter');
    assert.match(await p.locator('.compra').innerText(), /R\$\s?11,20/);
    await p.check('[data-comprado=ovo]');
    assert.match(await p.locator('.cartao-topo:has-text("Lista de compras")').innerText(), /tudo comprado/);
    await cabe('plano e compras');
    // Amanhã, no Hoje: "+ Plano de hoje" marca o Café de uma vez.
    await p.clock.fastForward(24 * 60 * 60 * 1000);
    await recarregar(p);
    await p.waitForSelector('.item');
    await p.click('[data-acao=usar-plano]');
    assert.equal(await p.inputValue('[data-qtd=ovo]'), '2');
    await cabe('hoje com plano');
    assert.deepEqual(erros, []);
    await ctx.close();
  });
}

for (const tema of ['light', 'dark']) {
  test(`cardápios prontos: salvar nas refeições, entrar no plano e "Comi hoje" (tema ${tema === 'light' ? 'claro' : 'escuro'})`, async () => {
    const { p, ctx, erros } = await abrir({ tema, relogio: new Date(2026, 11, 10, 8, 0, 0) });
    // Com o módulo Receitas desligado, os cardápios prontos ficam no Plano (com ele ligado, na biblioteca).
    await aba(p, 'perfil');
    await p.click('[data-acao=modulo][data-k=receitas]');
    await aba(p, 'alimentos');
    assert.equal(await p.locator('[data-acao=alim-vista][data-v=receitas]').count(), 0);
    await p.click('[data-acao=alim-vista][data-v=plano]');
    assert.ok(await p.locator('.cardapio').count() >= 10);
    await p.click('[data-acao=pronto-salvar][data-id=crepioca]');
    assert.equal(await p.locator('[data-acao=pronto-tirar][data-id=crepioca]').count(), 1);
    // Já aparece para montar o plano.
    await p.click('[data-acao=plano-ref]:has-text("Crepioca")');
    assert.match(await p.locator('.plano-semana').innerText(), /Qui[\s\S]*Crepioca/);
    await p.click('[data-acao=pronto-comi][data-id=crepioca]');
    await p.click('[data-acao=pronto-confirmar][data-id=crepioca]');
    await p.waitForSelector('.cardapio [role=status]');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, 'tela mais larga que o celular');
    assert.deepEqual(await alvosPequenos(p), []);
    await aba(p, 'hoje');
    assert.equal(await p.inputValue('[data-qtd=ovo]'), '2');
    assert.ok(await p.locator('[data-acao=usar-refeicao]:has-text("Crepioca")').count() === 1, 'aparece nas refeições do Hoje');
    assert.deepEqual(erros, []);
    await ctx.close();
  });
}

const cabeNoCelular = async (p, onde) => {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, `${onde}: tela mais larga que o celular`);
  assert.deepEqual(await alvosPequenos(p), [], `${onde}: botões menores que 44 px`);
};

for (const tema of ['light', 'dark']) {
  test(`lista de compras: adicionar, editar, marcar, concluir e usar de novo (tema ${tema === 'light' ? 'claro' : 'escuro'})`, async () => {
    const { p, ctx, erros } = await abrir({ tema, relogio: new Date(2026, 11, 10, 8, 0, 0) });
    p.on('dialog', (d) => d.accept());
    await aba(p, 'alimentos');
    await p.click('[data-acao=alim-vista][data-v=compras]');
    const por = async (nome, qtd, un) => {
      await p.fill('#compra-nome', nome);
      if (qtd) await p.fill('#form-compra [name=qtd]', qtd);
      if (un) await p.selectOption('#form-compra [name=un]', un);
      await p.press('#compra-nome', 'Enter');
      await p.waitForSelector(`.compra-linha:has-text("${nome}")`);
    };
    await por('Detergente');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'compra-nome', 'pronto para digitar o próximo');
    await por('Arroz', '1,5', 'kg');
    await por('Banana', '6');
    assert.match(await p.locator('.compra-secao:has-text("Limpeza")').innerText(), /Detergente/);
    assert.match(await p.locator('.compra-linha:has-text("Arroz")').innerText(), /1,5 kg/);
    // Editar.
    await p.click('[data-acao=compra-editar][aria-label="Editar Banana"]');
    await p.fill('#form-item [name=qtd]', '8');
    await cabeNoCelular(p, 'editando item');
    await p.click('#form-item button[type=submit]');
    assert.match(await p.locator('.compra-linha:has-text("Banana")').innerText(), /8 un/);
    // Remover.
    await p.click('[data-acao=compra-editar][aria-label="Editar Detergente"]');
    await p.click('[data-acao=compra-remover]');
    assert.equal(await p.locator('.compra-linha').count(), 2);
    // Marcar um e concluir: ele vai para o histórico e o outro fica.
    await p.check('.compra-linha:has-text("Banana") input');
    assert.match(await p.locator('.cartao-topo').innerText(), /Faltam 1/);
    await p.click('[data-acao=compras-concluir]');
    assert.equal(await p.locator('.compra-linha').count(), 1);
    await recarregar(p);
    await p.waitForSelector('.item');
    await aba(p, 'alimentos');
    await p.click('[data-acao=alim-vista][data-v=compras]');
    assert.match(await p.locator('.compra-linha').innerText(), /Arroz/);
    await p.click('[data-acao=hist-abrir]');
    await p.click('.historico-compra summary');
    await cabeNoCelular(p, 'histórico de compras');
    await p.click('[data-acao=hist-usar]');
    assert.match(await p.locator('.compra-linha:has-text("Banana")').innerText(), /8 un/);
    assert.deepEqual(erros, []);
    await ctx.close();
  });

  test(`receitas: criar, sugerir com o que tem, registrar no Hoje e pôr na lista (tema ${tema === 'light' ? 'claro' : 'escuro'})`, async () => {
    const { p, ctx, erros } = await abrir({ tema, relogio: new Date(2026, 11, 10, 8, 0, 0) });
    p.on('dialog', (d) => d.accept());
    await aba(p, 'alimentos');
    await p.click('[data-acao=alim-vista][data-v=receitas]');
    assert.ok(await p.locator('.receita-cartao').count() >= 10, 'as prontas aparecem na biblioteca');
    await cabeNoCelular(p, 'biblioteca');
    // Cadastro: salvar vazio avisa e não perde o que foi digitado.
    await p.click('[data-acao=receita-nova]');
    await p.fill('[data-ing="0"][data-k=nome]', 'Ovo');
    await p.click('#form-receita button[type=submit]');
    assert.match(await p.locator('[role=alert]').innerText(), /nome/);
    assert.equal(await p.inputValue('[data-ing="0"][data-k=nome]'), 'Ovo');
    await p.fill('[data-rec=nome]', 'Omelete do João');
    await p.fill('[data-rec=tempo]', '12');
    await p.fill('[data-rec=porcoes]', '2');
    await p.fill('[data-ing="0"][data-k=qtd]', '4');
    await p.fill('[data-ing="1"][data-k=nome]', 'Orégano');
    await p.selectOption('[data-ing="1"][data-k=un]', 'a gosto');
    await p.click('[data-acao=ing-mais]');
    await p.fill('[data-ing="2"][data-k=nome]', 'Cebola roxa');
    await p.fill('[data-ing="2"][data-k=qtd]', '1');
    await p.fill('[data-rec=preparo]', 'Bata os ovos.\nLeve à frigideira.');
    await p.fill('[data-rec=etiquetas]', 'rápida');
    assert.match(await p.locator('[data-nota="0"]').innerText(), /Ovo/);
    await cabeNoCelular(p, 'cadastro de receita');
    await p.click('#form-receita button[type=submit]');
    assert.match(await p.locator('h1').innerText(), /Omelete do João/);
    assert.match(await p.locator('.tela').innerText(), /Fora da conta: orégano, cebola roxa/);
    await cabeNoCelular(p, 'receita aberta');
    // Registrar 1 porção = 2 ovos no Hoje.
    await p.click('[data-acao=receita-comi]');
    assert.match(await p.locator('.confirmar').innerText(), /Ovo cozido: 2[\s\S]*estimados/, 'mostra o que vai registrar');
    await cabeNoCelular(p, 'confirmação do registro');
    await p.click('[data-acao=receita-confirmar]');
    await p.waitForSelector('[role=status]');
    // Lista de compras: a receita inteira (2 porções = 4 ovos).
    await p.click('[data-acao=receita-comprar]');
    await p.click('[data-acao=receita-refeicao]');
    await p.click('[data-acao=receita-favorita]');
    await p.click('[data-acao=receita-fechar]');
    // Sugestão com o que tem em casa.
    await p.click('[data-acao=despensa-abrir]');
    await p.click('[data-acao=despensa]:text-is("Ovo")');
    await p.click('[data-acao=receita-filtro][data-k=tenho]');
    assert.match(await p.locator('.receita-cartao:has-text("Omelete do João")').innerText(), /Falta: cebola roxa/);
    await cabeNoCelular(p, 'sugestões');
    await p.click('[data-acao=receita-filtro][data-k=tenho]');
    // Filtros e busca.
    await p.click('[data-acao=receita-filtros]');
    await p.click('[data-acao=receita-filtro][data-k=tempo][data-v="15"]');
    await p.click('[data-acao=receita-filtro][data-k=minhas]');
    assert.equal(await p.locator('.receita-cartao').count(), 1);
    await cabeNoCelular(p, 'filtros');
    await p.click('[data-acao=receita-filtros-limpar]');
    await p.locator('#busca-receita').pressSequentially('crepioca');
    assert.equal(await p.inputValue('#busca-receita'), 'crepioca');
    assert.equal(await p.locator('.receita-cartao').count(), 1);
    // Conferir a lista e o dia.
    await p.click('[data-acao=alim-vista][data-v=compras]');
    assert.match(await p.locator('.compra-linha:has-text("Ovo")').innerText(), /4 un/);
    assert.equal(await p.locator('.compra-linha:has-text("Orégano")').count(), 0);
    await aba(p, 'hoje');
    assert.equal(await p.inputValue('[data-qtd=ovo]'), '2');
    assert.equal(await p.locator('[data-acao=usar-refeicao]:has-text("Omelete do João")').count(), 1);
    // Reabrir: tudo continua salvo.
    await recarregar(p);
    await p.waitForSelector('.item');
    await aba(p, 'alimentos');
    await p.click('[data-acao=alim-vista][data-v=receitas]');
    await p.click('[data-acao=receita-abrir]:has-text("Omelete do João")');
    assert.match(await p.locator('.preparo').innerText(), /Bata os ovos/);
    await p.click('[data-acao=receita-apagar]');
    assert.equal(await p.locator('.receita-cartao:has-text("Omelete do João")').count(), 0);
    assert.deepEqual(erros, []);
    await ctx.close();
  });
}

test('plano da semana vai para a lista de compras sem dobrar; módulos desligados somem sem apagar nada', async () => {
  const { p, ctx, erros } = await abrir({ relogio: new Date(2026, 11, 10, 8, 0, 0) });
  await aba(p, 'alimentos');
  await p.click('[data-acao=alim-vista][data-v=receitas]');
  await p.click('[data-acao=receita-abrir][data-id=pronto-crepioca]');
  await p.click('[data-acao=receita-refeicao]');
  await p.click('[data-acao=receita-fechar]');
  await p.click('[data-acao=alim-vista][data-v=plano]');
  await p.click('[data-acao=plano-ref]:has-text("Crepioca")');
  for (let i = 0; i < 2; i++) {
    await p.click('[data-acao=plano-para-compras]');
    assert.match(await p.locator('.compra-linha:has-text("Ovo")').innerText(), /2 un/);
    await p.click('[data-acao=alim-vista][data-v=plano]');
  }
  await cabeNoCelular(p, 'plano com os módulos');
  await aba(p, 'perfil');
  await p.click('[data-acao=modulo][data-k=compras]');
  await p.click('[data-acao=modulo][data-k=receitas]');
  await cabeNoCelular(p, 'perfil');
  await aba(p, 'alimentos');
  assert.deepEqual(await p.locator('[data-acao=alim-vista]').allInnerTexts(), ['Cardápio', 'Plano e compras']);
  await aba(p, 'perfil');
  await p.click('[data-acao=modulo][data-k=compras]');
  await aba(p, 'alimentos');
  await p.click('[data-acao=alim-vista][data-v=compras]');
  assert.ok(await p.locator('.compra-linha').count() >= 2, 'a lista continua lá');
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('dados salvos por uma versão anterior continuam iguais', async () => {
  const { p, ctx, erros } = await abrir({ relogio: new Date(2026, 11, 10, 8, 0, 0) });
  await p.click('[data-acao=mais][data-id=ovo]');
  // Simula o arquivo da versão antiga: sem nenhum dos campos novos.
  const antes = await p.evaluate(() => {
    const e = JSON.parse(localStorage.getItem('alimentacao:v1'));
    for (const k of ['modulos', 'receitas', 'receitasFavoritas', 'despensa', 'compras']) delete e[k];
    e.refeicoes = [{ id: 'r1', nome: 'Café antigo', itens: { ovo: 2 } }];
    localStorage.setItem('alimentacao:v1', JSON.stringify(e));
    return e;
  });
  await recarregar(p);
  await p.waitForSelector('.item');
  await aba(p, 'alimentos');
  await p.click('[data-acao=alim-vista][data-v=compras]');
  await p.fill('#compra-nome', 'Sal');
  await p.press('#compra-nome', 'Enter');
  await p.waitForSelector('.compra-linha');
  const depois = await p.evaluate(() => JSON.parse(localStorage.getItem('alimentacao:v1')));
  for (const k of ['dias', 'refeicoes', 'perfil', 'meus', 'pesos', 'exames']) assert.deepEqual(depois[k], antes[k], k);
  assert.deepEqual(erros, []);
  await ctx.close();
});
