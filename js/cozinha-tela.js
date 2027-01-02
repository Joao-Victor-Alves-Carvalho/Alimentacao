// Telas dos módulos opcionais Receitas e Lista de compras (dentro da aba
// Alimentos). A lógica fica em receitas.js e compras.js (puras e testadas).
import {
  UNIDADES, SECOES, normalizarCompras, adicionarItem, adicionarVarios, editarItem, marcarItem, removerItem,
  concluirCompra, reutilizar, apagarHistorico, porSecao, textoQtd, chaveProduto, acharAlimento, nomeCompra,
  ehHabitual, alternarHabitual, naLista, usarHabituais, salvarLista, usarLista, apagarLista,
} from './compras.js';
import {
  TIPOS_RECEITA, POUCOS_INGREDIENTES, UNIDADES_LIVRES, FILTROS_PADRAO, unidadesDe, qtdNoAlimento, montarReceita,
  biblioteca, itensDaReceita, nutrientesPorPorcao, foraDaConta, idRefeicao, refeicaoDaReceita, faltam,
  ingredientesConhecidos, sugerida, filtrar, etiquetasDe, itensDeCompra, informarDespensa, outrosDaDespensa,
  comprasDasReceitas, registroDeReceita,
} from './receitas.js';

const CORACAO = 'M12 20s-7-4.6-9-9a4.8 4.8 0 0 1 9-3.4A4.8 4.8 0 0 1 21 11c-2 4.4-9 9-9 9z';
const LAPIS = 'M5 19V15.5L15.5 5L19 8.5L8.5 19ZM13 7.5L16.5 11';
export const ESTIMATIVA = 'Valores estimados: soma dos ingredientes do cardápio (tabelas TACO e USDA ou rótulo). Marca, preparo e tamanho da porção mudam o resultado. Para medidas em volume, a conta aproxima 1 ml por 1 g.';
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const numTxt = (v) => (v > 0 ? String(Math.round(v * 100) / 100).replace('.', ',') : '');

export function criarCozinha({
  estado, persistir, render, esc, fmt, num, icone, ICONES, catalogo, ativos, hoje, dataCurta, registrarHoje, catalogoRegistro, seletor, abrirVista,
}) {
  const ui = {
    editItem: null, msgCompras: '', histAberto: false, habAberto: false, habEditar: false, listasAbertas: false, comprados: null,
    f: { ...FILTROS_PADRAO }, filtrosAbertos: false, despensaAberta: false,
    receita: null, fazer: 1, comer: 1, confirmar: false, msg: '',
    varias: null, // escolhendo receitas para a compra: { sel: { id: porcoes }, rever, tirar: { nome: true } }
    form: null, erroForm: '',
  };
  const ligado = (m) => estado().modulos?.[m] !== false;

  // ---------- estado salvo ----------
  const C = () => {
    const e = estado();
    if (!['itens', 'historico', 'habituais', 'listas'].every((k) => Array.isArray(e.compras?.[k]))) e.compras = normalizarCompras(e.compras);
    return e.compras;
  };
  const salvarC = (c) => { estado().compras = c; persistir(); };
  const despensa = () => (estado().despensa ??= {});
  const favoritas = () => (estado().receitasFavoritas ??= {});
  const todas = () => biblioteca(estado().receitas, catalogo());
  const receitaDe = (id) => todas().find((r) => r.id === id);
  const opcoes = (lista, atual) => lista.map(([v, n]) => `<option value="${esc(v)}"${v === atual ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const datalist = () => `<datalist id="lista-alimentos">${[...new Set(ativos().map(nomeCompra))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`;

  // ---------- lista de compras ----------
  function linhaItem(x) {
    if (ui.editItem === x.id) {
      return `<form class="compra-editar" id="form-item">
        <label class="campo"><span>Produto</span><input type="text" name="nome" maxlength="60" required value="${esc(x.nome)}"></label>
        <div class="grade-2"><label class="campo"><span>Quantidade</span><input type="text" inputmode="decimal" name="qtd" maxlength="8" value="${numTxt(x.qtd)}"></label>
          <label class="campo"><span>Unidade</span><select name="un">${opcoes(UNIDADES.map((u) => [u, u]), x.un)}</select></label></div>
        <label class="campo"><span>Categoria</span><select name="cat">${opcoes(SECOES.map((s) => [s.id, s.nome]), x.cat)}</select></label>
        <label class="check"><input type="checkbox" name="habitual" ${ehHabitual(C(), x) ? 'checked' : ''}> Item habitual (costumo comprar)</label>
        <div class="acoes acoes-espaco"><button type="button" class="btn btn-texto-perigo" data-acao="compra-remover" data-id="${esc(x.id)}">Remover</button>
          <span class="acoes"><button type="button" class="btn btn-contorno" data-acao="compra-editar-fechar">Cancelar</button>
          <button type="submit" class="btn btn-primario">Salvar</button></span></div></form>`;
    }
    const q = textoQtd(x);
    return `<div class="compra-linha"><label class="compra${x.ok ? ' compra-ok' : ''}">
        <input type="checkbox" data-compra="${esc(x.id)}" ${x.ok ? 'checked' : ''}>
        <span class="item-txt"><span>${esc(x.nome)}</span>${q ? `<span class="suave">${q}</span>` : ''}</span></label>
      <button class="icone-btn" data-acao="compra-editar" data-id="${esc(x.id)}" aria-label="Editar ${esc(x.nome)}">${icone(LAPIS, 20)}</button></div>`;
  }

  const cabecalho = (acao, aberto, nome, info) => `<button class="cat-cab" data-acao="${acao}" aria-expanded="${aberto}"><span class="cat-nome">${nome}</span><span class="suave">${info}</span>${icone(aberto ? ICONES.baixo : ICONES.dir, 18)}</button>`;
  function secaoHabituais(c) {
    const fora = c.habituais.filter((x) => !naLista(c, x)).length;
    const pills = c.habituais.map((x) => {
      const q = textoQtd(x);
      if (ui.habEditar) return `<button class="pill pill-remover" data-acao="hab-tirar" data-id="${esc(x.id)}" aria-label="Tirar ${esc(x.nome)} dos habituais">${esc(x.nome)} ×</button>`;
      const ja = naLista(c, x);
      return `<button class="pill" data-acao="hab-usar" data-id="${esc(x.id)}" ${ja ? 'disabled' : ''}>${ja ? '✓' : '+'} ${esc(x.nome)}${q ? ` <span class="suave">${q}</span>` : ''}</button>`;
    }).join('');
    return `<section class="categoria">${cabecalho('hab-abrir', ui.habAberto, 'Itens habituais', c.habituais.length || 'nenhum ainda')}
      ${!ui.habAberto ? '' : c.habituais.length ? `<div class="pills">${pills}</div>
        <div class="acoes">${fora > 1 && !ui.habEditar ? '<button class="btn btn-contorno" data-acao="hab-todos">Pôr todos na lista</button>' : ''}
          <button class="btn btn-link" data-acao="hab-editar" aria-pressed="${ui.habEditar}">${ui.habEditar ? 'Pronto' : 'Tirar algum'}</button></div>`
        : '<p class="suave">Edite um item da lista (lápis) e marque “Item habitual”. Ele fica aqui para voltar à lista com um toque.</p>'}</section>`;
  }
  function secaoListas(c) {
    return `<section class="categoria">${cabecalho('listas-abrir', ui.listasAbertas, 'Listas salvas', c.listas.length || 'para usar de novo')}
      ${!ui.listasAbertas ? '' : `<div class="cartao">
        ${c.listas.map((l) => `<details class="historico-compra"><summary>${esc(l.nome)} · ${plural(l.itens.length, 'item', 'itens')}</summary>
          <p class="suave">${l.itens.map((x) => esc(`${x.nome}${x.qtd ? ` (${textoQtd(x)})` : ''}`)).join(', ')}</p>
          <div class="acoes acoes-espaco"><button class="btn btn-texto-perigo" data-acao="lista-apagar" data-id="${esc(l.id)}">Apagar</button>
            <button class="btn btn-contorno" data-acao="lista-usar" data-id="${esc(l.id)}">Pôr na lista</button></div></details>`).join('')}
        ${c.itens.length ? `<form class="linha-acao" id="form-lista"><label class="campo"><span>Salvar a lista atual como</span><input type="text" name="nome" maxlength="40" autocomplete="off" required placeholder="Ex.: Mercado do mês"></label>
          <button type="submit" class="btn btn-contorno">Salvar</button></form>` : '<p class="suave">Monte uma lista acima e salve aqui com um nome.</p>'}</div>`}</section>`;
  }

  function telaCompras() {
    const c = C();
    const faltam_ = c.itens.filter((x) => !x.ok);
    const pegos = c.itens.filter((x) => x.ok);
    const hist = c.historico.map((h) => `<details class="historico-compra"><summary>${dataCurta(h.data)} · ${plural(h.itens.length, 'item', 'itens')}</summary>
        <p class="suave">${h.itens.map((x) => esc(`${x.nome}${x.qtd ? ` (${textoQtd(x)})` : ''}`)).join(', ')}</p>
        <div class="acoes acoes-espaco"><button class="btn btn-texto-perigo" data-acao="hist-apagar" data-id="${esc(h.id)}">Apagar</button>
          <button class="btn btn-contorno" data-acao="hist-usar" data-id="${esc(h.id)}">Usar de novo</button></div></details>`).join('');
    return `<div class="tela">
      <div><p class="rotulo">Alimentos</p><h1>Lista de compras</h1></div>
      ${seletor()}
      <form class="cartao form" id="form-compra">
        <label class="campo"><span>O que falta em casa?</span><input type="text" name="nome" id="compra-nome" list="lista-alimentos" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Ex.: Ovo, detergente"></label>
        <div class="compra-nova"><label class="campo"><span>Quantidade</span><input type="text" inputmode="decimal" name="qtd" maxlength="8" placeholder="opcional"></label>
          <label class="campo"><span>Unidade</span><select name="un">${opcoes(UNIDADES.map((u) => [u, u]), 'un')}</select></label>
          <button type="submit" class="btn btn-primario">Adicionar</button></div>
        ${datalist()}
      </form>
      ${ui.msgCompras ? `<section class="faixa faixa-ok" role="status"><span>${esc(ui.msgCompras)}</span>
        ${ui.comprados && ligado('receitas') ? '<button class="btn btn-contorno" data-acao="comprados-casa">Marcar como “tenho em casa”</button>' : ''}</section>` : ''}
      ${secaoHabituais(c)}
      ${c.itens.length ? `<section class="cartao">
        <div class="cartao-topo"><h2>${faltam_.length ? `Faltam ${faltam_.length}` : 'Tudo no carrinho'}</h2><span class="suave">${pegos.length} de ${c.itens.length} no carrinho</span></div>
        ${porSecao(faltam_).map((s) => `<div class="compra-secao"><h3 class="cardapio-tipo">${esc(s.nome)}</h3>${s.itens.map(linhaItem).join('')}</div>`).join('')}
        ${pegos.length ? `<div class="compra-secao"><h3 class="cardapio-tipo">No carrinho</h3>${pegos.map(linhaItem).join('')}</div>` : ''}
        <div class="acoes acoes-espaco"><button class="btn btn-texto-perigo" data-acao="compras-limpar">Limpar lista</button>
          <button class="btn btn-primario" data-acao="compras-concluir" ${pegos.length ? '' : 'disabled'}>Concluir compra</button></div>
      </section>` : `<p class="vazio">Sua lista está vazia. Escreva um produto acima${ligado('receitas') ? ' ou abra uma receita e toque em “Pôr na lista de compras”' : ''}.</p>`}
      ${secaoListas(c)}
      ${hist ? `<section class="categoria">
        <button class="cat-cab" data-acao="hist-abrir" aria-expanded="${ui.histAberto}"><span class="cat-nome">Compras anteriores</span><span class="suave">${c.historico.length}</span>${icone(ui.histAberto ? ICONES.baixo : ICONES.dir, 18)}</button>
        ${ui.histAberto ? `<div class="cartao">${hist}</div>` : ''}</section>` : ''}
    </div>`;
  }

  // ---------- biblioteca ----------
  const botaoFavorita = (r) => {
    const on = Boolean(favoritas()[r.id]);
    return `<button class="icone-btn favorita" data-acao="receita-favorita" data-id="${esc(r.id)}" aria-pressed="${on}" aria-label="${on ? 'Tirar dos favoritos' : 'Favoritar'}: ${esc(r.nome)}">${icone(CORACAO, 22)}</button>`;
  };
  function textoFalta(r) {
    if (!Object.keys(despensa()).length) return '';
    const f = faltam(r, despensa());
    if (!f.length) return '<span class="st st-ok">Você tem tudo</span>';
    return sugerida(r, despensa()) ? `<span class="st st-perto">Falta: ${esc(f.map((x) => x.nome.toLowerCase()).join(', '))}</span>` : '';
  }
  function cartaoReceita(r) {
    const n = nutrientesPorPorcao(r, catalogo());
    const info = [r.tempo && `~${r.tempo} min`, plural(r.porcoes, 'porção', 'porções'), n.kcal > 0 && `≈ ${fmt(n.kcal)} kcal`, n.prot > 0 && `${fmt(n.prot)} g prot.`].filter(Boolean).join(' · ');
    if (ui.varias) {
      return `<div class="cartao receita-cartao"><label class="escolha"><input type="checkbox" data-varias="${esc(r.id)}" ${ui.varias.sel[r.id] ? 'checked' : ''}>
        <span class="item-txt"><strong>${esc(r.nome)}</strong><span class="suave">${info}</span>${textoFalta(r)}</span></label></div>`;
    }
    return `<div class="cartao receita-cartao"><button class="receita-abrir" data-acao="receita-abrir" data-id="${esc(r.id)}">
        <strong>${esc(r.nome)}</strong><span class="suave">${info}</span>${textoFalta(r)}</button>${botaoFavorita(r)}</div>`;
  }
  function listaReceitas() {
    const lista = filtrar(todas(), ui.f, { despensa: despensa(), favoritas: favoritas() });
    if (!lista.length) {
      return `<p class="vazio" role="status">${ui.f.tenho && !Object.keys(despensa()).length
        ? 'Marque acima o que você tem em casa e as sugestões aparecem aqui.' : 'Nenhuma receita com esses filtros.'}</p>`;
    }
    // Nas sugestões, a ordem é a do que falta menos; no resto, por tipo de refeição.
    if (ui.f.tenho) return `<div class="lista">${lista.map(cartaoReceita).join('')}</div>`;
    return TIPOS_RECEITA.map((t) => {
      const l = lista.filter((r) => r.tipo === t.id);
      return l.length ? `<h3 class="cardapio-tipo">${t.nome}</h3><div class="lista">${l.map(cartaoReceita).join('')}</div>` : '';
    }).join('');
  }
  function telaBiblioteca() {
    const f = ui.f;
    const recs = todas();
    const pill = (k, v, nome) => `<button class="pill" data-acao="receita-filtro" data-k="${k}" data-v="${esc(v)}" aria-pressed="${typeof f[k] === 'boolean' ? f[k] : String(f[k]) === String(v)}">${esc(nome)}</button>`;
    const extras = [f.tempo, f.poucos, f.minhas, f.etiqueta].filter(Boolean).length;
    const sug = recs.filter((r) => sugerida(r, despensa())).length;
    const conhecidos = ingredientesConhecidos(recs);
    const outros = outrosDaDespensa(despensa(), conhecidos, catalogo());
    const tenho = conhecidos.filter((x) => despensa()[x.chave]).length + outros.length;
    const escolhidas = ui.varias ? Object.keys(ui.varias.sel).length : 0;
    return `<div class="tela">
      <div><p class="rotulo">Alimentos</p><h1>Receitas</h1></div>
      ${seletor()}
      ${ui.msg ? `<section class="faixa faixa-ok" role="status"><span>${esc(ui.msg)}</span></section>` : ''}
      ${ui.varias ? `<section class="faixa faixa-info"><strong>Escolha as receitas</strong><span>Marque as que pretende fazer. Depois você vê a lista junta, sem o que já tem em casa, antes de ir para as compras.</span></section>`
        : `<div class="acoes"><button class="btn btn-primario" data-acao="receita-nova">+ Nova receita</button>
        ${ligado('compras') ? '<button class="btn btn-contorno" data-acao="varias-abrir">Compras de várias receitas</button>' : ''}</div>`}
      <section class="categoria">
        <button class="cat-cab" data-acao="despensa-abrir" aria-expanded="${ui.despensaAberta}"><span class="cat-nome">O que tenho em casa</span><span class="suave">${tenho ? plural(tenho, 'marcado', 'marcados') : 'para sugerir receitas'}</span>${icone(ui.despensaAberta ? ICONES.baixo : ICONES.dir, 18)}</button>
        ${ui.despensaAberta ? `<form class="linha-acao" id="form-despensa"><label class="campo"><span>Escreva um ingrediente</span><input type="text" name="nome" id="despensa-nome" list="lista-alimentos" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Ex.: batata, curry"></label>
            <button type="submit" class="btn btn-contorno">Tenho</button>${datalist()}</form>
          ${outros.length ? `<div class="pills">${outros.map((x) => `<button class="pill" data-acao="despensa" data-id="${esc(x.chave)}" aria-pressed="true">${esc(x.nome)}</button>`).join('')}</div>` : ''}
          <span class="suave">Ou toque no que você tem, entre os ingredientes das receitas. Só vale o que você marcar.</span>
          <div class="pills">${conhecidos.map((x) => `<button class="pill" data-acao="despensa" data-id="${esc(x.chave)}" aria-pressed="${Boolean(despensa()[x.chave])}">${esc(x.nome.replace(/\s*\([^)]*\)|\s+(cozid[oa]|grelhad[oa])/g, ''))}</button>`).join('')}</div>
          ${tenho ? '<button class="btn btn-contorno" data-acao="despensa-limpar">Desmarcar tudo</button>' : ''}` : ''}
      </section>
      <div class="pilha">
        <label class="campo"><span>Buscar receita ou ingrediente</span><input type="search" id="busca-receita" value="${esc(f.busca)}" placeholder="Ex.: banana"></label>
        <div class="pills">${pill('tenho', '1', `Ideias com o que tenho${sug ? ` (${sug})` : ''}`)}${pill('favoritas', '1', 'Favoritas')}
          <button class="pill" data-acao="receita-filtros" aria-expanded="${ui.filtrosAbertos}">Filtros${extras ? ` (${extras})` : ''}</button></div>
        ${ui.filtrosAbertos ? `<div class="cartao">
          <div class="perfil-bloco" role="group" aria-label="Tempo de preparo"><span>Tempo de preparo</span><div class="pills">${pill('tempo', 0, 'Qualquer')}${pill('tempo', 15, 'Até 15 min')}${pill('tempo', 30, 'Até 30 min')}</div></div>
          <div class="perfil-bloco" role="group" aria-label="Praticidade e preferências"><span>Praticidade e preferências</span><div class="pills">${pill('poucos', '1', `Até ${POUCOS_INGREDIENTES} ingredientes`)}${pill('minhas', '1', 'Só as minhas')}
            ${etiquetasDe(recs).map((e) => pill('etiqueta', e, e.charAt(0).toUpperCase() + e.slice(1))).join('')}</div></div>
          ${extras ? '<button class="btn btn-contorno" data-acao="receita-filtros-limpar">Limpar filtros</button>' : ''}</div>` : ''}
      </div>
      <div class="pilha" id="lista-receitas">${listaReceitas()}</div>
      ${ui.varias ? `<div class="barra-escolha"><button class="btn btn-link" data-acao="varias-fechar">Cancelar</button>
        <button class="btn btn-primario" data-acao="varias-rever" ${escolhidas ? '' : 'disabled'}>Ver lista${escolhidas ? ` (${plural(escolhidas, 'receita', 'receitas')})` : ''}</button></div>` : ''}
    </div>`;
  }

  // ---------- lista de compras de várias receitas ----------
  const escolhidasV = () => Object.entries(ui.varias.sel).map(([id, porcoes]) => ({ receita: receitaDe(id), porcoes })).filter((x) => x.receita);
  function telaVarias() {
    const { itens, tenho } = comprasDasReceitas(escolhidasV(), catalogo(), despensa());
    const vao = itens.filter((x) => !ui.varias.tirar[chaveProduto(x)]).length;
    return `<div class="tela">
      <div class="barra-topo"><button class="btn btn-link btn-voltar" data-acao="varias-voltar">${icone(ICONES.esq, 20)} Receitas</button></div>
      <div><h1>Compras das receitas</h1><p class="suave">Nada foi para a lista ainda. Confira e ajuste.</p></div>
      <section class="cartao"><h2>Quantas porções</h2>${escolhidasV().map(({ receita: r, porcoes }) => `<div class="receita-acao"><span>${esc(r.nome)}</span>
        <div class="stepper"><button class="passo" data-acao="varias-passo" data-id="${esc(r.id)}" data-d="-1" aria-label="Menos porções de ${esc(r.nome)}" ${porcoes <= 1 ? 'disabled' : ''}>−</button>
          <span class="qtd"><b class="porcao-num">${fmt(porcoes)}</b><span class="qtd-un">${porcoes > 1 ? 'porções' : 'porção'}</span></span>
          <button class="passo" data-acao="varias-passo" data-id="${esc(r.id)}" data-d="1" aria-label="Mais porções de ${esc(r.nome)}">+</button></div></div>`).join('')}</section>
      <section class="cartao"><div class="cartao-topo"><h2>Para comprar</h2><span class="suave">${vao} de ${itens.length}</span></div>
        ${itens.length ? `<div class="lista-compras">${itens.map((x) => { const k = chaveProduto(x); const q = textoQtd(x); return `<label class="compra"><input type="checkbox" data-gerar="${esc(k)}" ${ui.varias.tirar[k] ? '' : 'checked'}>
          <span class="item-txt"><span>${esc(x.nome)}</span>${q ? `<span class="suave">${q}</span>` : ''}</span></label>`; }).join('')}</div>
          <span class="suave">Arroz, feijão, massa e carnes já estão convertidos para o peso cru (aproximado).</span>`
          : '<p class="suave">Pelo que você marcou em casa, não falta nada.</p>'}
        ${tenho.length ? `<span class="suave">Você já tem: ${esc(tenho.join(', ').toLowerCase())}.</span>` : ''}</section>
      <button class="btn btn-primario btn-largo btn-alto" data-acao="varias-por" ${vao ? '' : 'disabled'}>Pôr na lista de compras</button>
    </div>`;
  }

  // ---------- uma receita ----------
  function qtdIngrediente(x, fator) {
    const a = x.alimento && catalogo()[x.alimento];
    if (x.un === 'a gosto' || !(x.qtd > 0)) return x.un === 'a gosto' ? 'a gosto' : '';
    const q = x.qtd * fator;
    if (x.un !== 'medida') return `${fmt(q)} ${x.un}`;
    const m = a?.medida;
    if (!m) return `${fmt(q * (x.gm || 0))} g`;
    return `${fmt(q)} ${q === 1 ? m.nome : m.plural}${m.gramas >= 1 ? ` (${fmt(qtdNoAlimento({ ...x, qtd: q }, a) * m.gramas)} g)` : ''}`;
  }
  const passo = (k, v, rotulo) => `<div class="stepper"><button class="passo" data-acao="receita-passo" data-k="${k}" data-d="-1" aria-label="Menos porções ${rotulo}" ${v <= (k === 'comer' ? 0.5 : 1) ? 'disabled' : ''}>−</button>
      <span class="qtd"><b class="porcao-num">${fmt(v)}</b><span class="qtd-un">${v > 1 ? 'porções' : 'porção'}</span></span>
      <button class="passo" data-acao="receita-passo" data-k="${k}" data-d="1" aria-label="Mais porções ${rotulo}">+</button></div>`;

  // Mostra exatamente o que vai para o dia, antes de registrar.
  function painelConfirmar(r) {
    const cat = catalogoRegistro();
    const reg = registroDeReceita(r, cat, ui.comer, Date.now());
    const fora = foraDaConta(r, cat);
    return `<div class="confirmar" role="group" aria-label="Confirmar registro"><strong>Registrar ${fmt(ui.comer)} ${ui.comer > 1 ? 'porções' : 'porção'} em hoje?</strong>
      <ul>${Object.entries(reg.itens).map(([id, q]) => `<li>${esc(cat[id].nome)}: ${fmt(q)} ${cat[id].medida ? esc(q === 1 ? cat[id].medida.nome : cat[id].medida.plural) : 'g'}</li>`).join('')}</ul>
      <span>${Object.keys(reg.itens).length ? `≈ ${fmt(reg.kcal)} kcal` : 'Sem estimativa disponível'}${fora.length ? ` (sem contar ${esc(fora.join(', ').toLowerCase())})` : ''}</span>
      <span class="estimado">${ESTIMATIVA}</span>
      <div class="acoes"><button class="btn btn-contorno" data-acao="receita-nao">Cancelar</button><button class="btn btn-primario" data-acao="receita-confirmar" ${Object.keys(reg.itens).length ? '' : 'disabled'}>Confirmar registro</button></div></div>`;
  }

  function telaReceita(r) {
    const cat = catalogo();
    const n = nutrientesPorPorcao(r, cat);
    const conta = Object.keys(itensDaReceita(r, cat)).length > 0;
    const fora = foraDaConta(r, cat);
    const salva = (estado().refeicoes ?? []).some((x) => x.id === idRefeicao(r));
    const falta = faltam(r, despensa()).length;
    const usa = faltam(r, {}).length;
    return `<div class="tela">
      <div class="barra-topo"><button class="btn btn-link btn-voltar" data-acao="receita-fechar">${icone(ICONES.esq, 20)} Receitas</button>${botaoFavorita(r)}</div>
      <div><h1>${esc(r.nome)}</h1><p class="suave">${[r.tempo && `cerca de ${r.tempo} min`, `${r.rendimento ? `rende ${esc(r.rendimento)}, ` : 'rende '}${plural(r.porcoes, 'porção', 'porções')}`, ...r.etiquetas.map(esc)].filter(Boolean).join(' · ')}</p></div>
      ${ui.msg ? `<section class="faixa faixa-ok" role="status"><span>${esc(ui.msg)}</span></section>` : ''}
      ${conta ? `<section class="cartao"><div class="cartao-topo"><span class="suave">Por porção</span><span class="estimado">valores estimados</span></div><div class="macros4"><span><b>${fmt(n.kcal)}</b>kcal</span><span><b>${fmt(n.prot)} g</b>proteína</span><span><b>${fmt(n.carb)} g</b>carbo</span><span><b>${fmt(n.gord)} g</b>gordura</span></div>
        ${fora.length ? `<span class="suave">Fora da conta: ${esc(fora.join(', ').toLowerCase())}.</span>` : ''}
        <div class="receita-acao"><span>Quanto comi</span>${passo('comer', ui.comer, 'que comi')}</div>
        ${ui.confirmar ? painelConfirmar(r) : '<button class="btn btn-primario btn-largo" data-acao="receita-comi">Registrar no Hoje</button>'}
        <button class="btn btn-contorno btn-largo" data-acao="receita-refeicao">${salva ? 'Tirar das refeições salvas' : 'Salvar nas refeições (Hoje e plano)'}</button></section>`
        : '<section class="faixa faixa-aviso"><span>Os ingredientes desta receita não estão no cardápio do app, então ela não pode ser registrada no Hoje.</span></section>'}
      <section class="cartao"><h2>Ingredientes</h2>
        <div class="receita-acao"><span>Quanto vou fazer</span>${passo('fazer', ui.fazer, 'que vou fazer')}</div>
        <div class="ingredientes">${r.ingredientes.map((x) => `<div class="ingrediente"><span>${esc(x.nome)}</span><span class="suave">${esc(qtdIngrediente(x, ui.fazer / r.porcoes))}</span></div>`).join('')}</div>
        ${ligado('compras') && usa ? `<button class="btn btn-contorno btn-largo" data-acao="receita-comprar">${falta && falta < usa ? `Pôr na lista o que falta (${falta})` : 'Pôr na lista de compras'}</button>
          ${falta ? '' : '<span class="suave">Você marcou que tem tudo em casa; tocar acima põe todos os ingredientes na lista.</span>'}` : ''}</section>
      ${r.preparo ? `<section class="cartao"><h2>Modo de preparo</h2><p class="preparo">${esc(r.preparo)}</p></section>` : ''}
      <div class="acoes acoes-espaco">${r.pronta ? '<span></span>' : '<button class="btn btn-texto-perigo" data-acao="receita-apagar">Apagar receita</button>'}
        <button class="btn btn-contorno" data-acao="receita-editar">${r.pronta ? 'Fazer minha versão' : 'Editar'}</button></div>
    </div>`;
  }

  // ---------- cadastro ----------
  const ligar = (nome) => acharAlimento(nome, ativos());
  const unidadesIng = (al) => (al ? unidadesDe(al).map((u) => [u, u === 'medida' ? al.medida.nome : u]) : UNIDADES_LIVRES.map((u) => [u, u]));
  const notaIng = (x, al) => (!x.nome.trim() ? '' : al ? `Conta nos nutrientes como ${al.nome}` : 'Não está no cardápio: fica só na receita e nas compras');
  function linhaIngrediente(x, i) {
    const al = ligar(x.nome);
    return `<div class="ing-linha">
      <label class="campo ing-nome"><span>Ingrediente ${i + 1}</span><input type="text" list="lista-alimentos" maxlength="60" autocomplete="off" data-ing="${i}" data-k="nome" value="${esc(x.nome)}"></label>
      <button type="button" class="circulo circulo-cinza" data-acao="ing-tirar" data-i="${i}" aria-label="Tirar ingrediente ${i + 1}">×</button>
      <label class="campo"><span>Quantidade</span><input type="text" inputmode="decimal" maxlength="8" data-ing="${i}" data-k="qtd" value="${esc(x.qtd)}"></label>
      <label class="campo ing-un"><span>Unidade</span><select data-ing="${i}" data-k="un">${opcoes(unidadesIng(al), x.un)}</select></label>
      <span class="suave ing-nota" data-nota="${i}">${esc(notaIng(x, al))}</span></div>`;
  }
  function telaForm() {
    const d = ui.form;
    return `<div class="tela">
      <div class="barra-topo"><button class="btn btn-link btn-voltar" data-acao="receita-form-fechar">${icone(ICONES.esq, 20)} Cancelar</button></div>
      <h1>${d.id ? 'Editar receita' : 'Nova receita'}</h1>
      <form class="pilha form" id="form-receita">
        <section class="cartao">
          <label class="campo"><span>Nome</span><input type="text" maxlength="60" data-rec="nome" value="${esc(d.nome)}" placeholder="Ex.: Panqueca de banana"></label>
          <label class="campo"><span>Tipo</span><select data-rec="tipo">${opcoes(TIPOS_RECEITA.map((t) => [t.id, t.nome]), d.tipo)}</select></label>
          <div class="grade-2"><label class="campo"><span>Tempo aproximado (min)</span><input type="text" inputmode="numeric" maxlength="4" data-rec="tempo" value="${esc(d.tempo)}" placeholder="opcional"></label>
            <label class="campo"><span>Dividida em (porções)</span><input type="text" inputmode="numeric" maxlength="3" data-rec="porcoes" value="${esc(d.porcoes)}"></label></div>
          <label class="campo"><span>Rendimento (opcional, só informa)</span><input type="text" maxlength="40" data-rec="rendimento" value="${esc(d.rendimento)}" placeholder="Ex.: 12 muffins, 1 forma média"></label>
        </section>
        <section class="cartao"><h2>Ingredientes</h2><span class="suave">Quantidades da receita inteira. O app divide pelas porções.</span>
          ${d.ingredientes.map(linhaIngrediente).join('')}
          <button type="button" class="btn btn-contorno" data-acao="ing-mais">+ Ingrediente</button></section>
        <section class="cartao">
          <label class="campo"><span>Modo de preparo</span><textarea rows="6" maxlength="4000" data-rec="preparo" placeholder="opcional">${esc(d.preparo)}</textarea></label>
          <label class="campo"><span>Etiquetas, separadas por vírgula (viram filtros)</span><input type="text" maxlength="120" data-rec="etiquetas" value="${esc(d.etiquetas)}" placeholder="Ex.: marmita, sem fogão, doce"></label></section>
        ${ui.erroForm ? `<section class="faixa faixa-perigo" role="alert"><span>${esc(ui.erroForm)}</span></section>` : ''}
        <button type="submit" class="btn btn-primario btn-largo btn-alto">Salvar receita</button>
        ${datalist()}
      </form></div>`;
  }
  const ingVazio = () => ({ nome: '', qtd: '', un: 'un' });
  function abrirForm(r) {
    ui.erroForm = '';
    ui.form = r ? {
      id: r.pronta ? null : r.id, nome: r.pronta ? `${r.nome} (minha versão)` : r.nome, tipo: r.tipo, tempo: r.tempo ? String(r.tempo) : '',
      porcoes: String(r.porcoes), rendimento: r.rendimento ?? '', preparo: r.preparo, etiquetas: r.etiquetas.join(', '),
      ingredientes: r.ingredientes.map((x) => ({ nome: x.nome, qtd: numTxt(x.qtd), un: x.un })),
    } : { id: null, nome: '', tipo: 'almoco', tempo: '', porcoes: '1', rendimento: '', preparo: '', etiquetas: '', ingredientes: [ingVazio(), ingVazio()] };
    scrollTo(0, 0);
  }
  function salvarForm() {
    const d = ui.form;
    const e = estado();
    const ings = d.ingredientes.filter((x) => x.nome.trim());
    const semQtd = ings.find((x) => ligar(x.nome) && !(num(x.qtd) > 0));
    ui.erroForm = !d.nome.trim() ? 'Dê um nome para a receita.' : !ings.length ? 'Coloque pelo menos um ingrediente.'
      : semQtd ? `Falta a quantidade de “${semQtd.nome.trim()}”.` : '';
    if (ui.erroForm) return;
    const nova = montarReceita({
      ...d, id: d.id ?? `rec-${Date.now()}`, tempo: num(d.tempo), porcoes: num(d.porcoes), ingredientes: ings.map((x) => ({ ...x, qtd: num(x.qtd) })),
    }, ativos());
    e.receitas = d.id ? e.receitas.map((r) => (r.id === d.id ? nova : r)) : [...(e.receitas ?? []), nova];
    // Refeição salva a partir desta receita acompanha a edição (dias já registrados não mudam).
    const ref = refeicaoDaReceita(nova, catalogo());
    if (Object.keys(ref.itens).length) e.refeicoes = (e.refeicoes ?? []).map((x) => (x.id === ref.id ? ref : x));
    persistir();
    ui.form = null;
    abrirReceita(nova);
    ui.msg = 'Receita salva.';
  }
  function abrirReceita(r) { ui.receita = r.id; ui.fazer = r.porcoes; ui.comer = 1; ui.confirmar = false; ui.msg = ''; scrollTo(0, 0); }

  function telaReceitas() {
    if (ui.form) return telaForm();
    if (ui.varias?.rever && escolhidasV().length) return telaVarias();
    const r = ui.receita && receitaDe(ui.receita);
    return r ? telaReceita(r) : telaBiblioteca();
  }

  // ---------- ações ----------
  const mudarC = (fn) => { ui.msgCompras = ''; ui.comprados = null; salvarC(fn(C())); };
  function porNaLista(itens, opcoesAdd) { mudarC((c) => adicionarVarios(c, itens, ativos(), Date.now(), opcoesAdd)); }
  const acoes = {
    'compra-editar': (el) => { ui.editItem = el.dataset.id; ui.msgCompras = ''; },
    'compra-editar-fechar': () => { ui.editItem = null; },
    'compra-remover': (el) => { mudarC((c) => removerItem(c, el.dataset.id)); ui.editItem = null; },
    'compras-limpar': () => { if (confirm('Tirar todos os itens da lista? As compras anteriores continuam guardadas.')) mudarC((c) => ({ ...c, itens: [] })); },
    'compras-concluir': () => {
      const { compras, comprados } = concluirCompra(C(), hoje(), Date.now());
      if (!comprados.length) return;
      salvarC(compras);
      ui.comprados = comprados; // só vão para "tenho em casa" se o João tocar no botão
      ui.editItem = null;
      ui.msgCompras = `Compra guardada no histórico.${compras.itens.length ? ` ${plural(compras.itens.length, 'item que faltou continua', 'itens que faltaram continuam')} na lista.` : ''}`;
      scrollTo(0, 0);
    },
    'comprados-casa': () => {
      for (const x of ui.comprados ?? []) estado().despensa = informarDespensa(despensa(), x.nome, ativos());
      persistir();
      ui.comprados = null; ui.msgCompras = 'Marcado em “O que tenho em casa”, na aba Receitas.';
    },
    'hab-abrir': () => { ui.habAberto = !ui.habAberto; ui.habEditar = false; },
    'hab-editar': () => { ui.habEditar = !ui.habEditar; },
    'hab-usar': (el) => mudarC((c) => usarHabituais(c, ativos(), Date.now(), [el.dataset.id])),
    'hab-todos': () => mudarC((c) => usarHabituais(c, ativos(), Date.now())),
    'hab-tirar': (el) => mudarC((c) => ({ ...c, habituais: c.habituais.filter((x) => x.id !== el.dataset.id) })),
    'listas-abrir': () => { ui.listasAbertas = !ui.listasAbertas; },
    'lista-usar': (el) => { mudarC((c) => usarLista(c, el.dataset.id, ativos(), Date.now())); ui.msgCompras = 'Itens postos na lista.'; scrollTo(0, 0); },
    'lista-apagar': (el) => { if (confirm('Apagar esta lista salva?')) mudarC((c) => apagarLista(c, el.dataset.id)); },
    'varias-abrir': () => { ui.varias = { sel: {}, rever: false, tirar: {} }; ui.msg = ''; },
    'varias-fechar': () => { ui.varias = null; },
    'varias-rever': () => { ui.varias.rever = true; scrollTo(0, 0); },
    'varias-voltar': () => { ui.varias.rever = false; scrollTo(0, 0); },
    'varias-passo': (el) => { const s = ui.varias.sel; s[el.dataset.id] = Math.min(50, Math.max(1, s[el.dataset.id] + Number(el.dataset.d))); },
    'varias-por': () => {
      const itens = comprasDasReceitas(escolhidasV(), catalogo(), despensa()).itens.filter((x) => !ui.varias.tirar[chaveProduto(x)]);
      porNaLista(itens);
      ui.varias = null;
      ui.msgCompras = `${plural(itens.length, 'item das receitas veio', 'itens das receitas vieram')} para a lista.`;
      abrirVista('compras');
    },
    'hist-abrir': () => { ui.histAberto = !ui.histAberto; },
    'hist-usar': (el) => { mudarC((c) => reutilizar(c, el.dataset.id, ativos(), Date.now())); ui.msgCompras = 'Itens de volta na lista.'; scrollTo(0, 0); },
    'hist-apagar': (el) => { if (confirm('Apagar esta compra do histórico?')) mudarC((c) => apagarHistorico(c, el.dataset.id)); },

    'receita-abrir': (el) => { const r = receitaDe(el.dataset.id); if (r) abrirReceita(r); },
    'receita-fechar': () => { ui.receita = null; ui.msg = ''; scrollTo(0, 0); },
    'receita-nova': () => { ui.msg = ''; abrirForm(null); },
    'receita-editar': () => abrirForm(receitaDe(ui.receita)),
    'receita-form-fechar': () => { ui.form = null; ui.erroForm = ''; },
    'receita-apagar': () => {
      const r = receitaDe(ui.receita);
      if (!r || !confirm(`Apagar a receita “${r.nome}”? O que já foi registrado nos dias não muda.`)) return;
      estado().receitas = estado().receitas.filter((x) => x.id !== r.id);
      delete favoritas()[r.id];
      persistir();
      ui.receita = null; ui.msg = 'Receita apagada.';
    },
    'receita-favorita': (el) => { const f = favoritas(); if (f[el.dataset.id]) delete f[el.dataset.id]; else f[el.dataset.id] = true; persistir(); },
    'receita-passo': (el) => {
      const { k, d } = el.dataset;
      const p = k === 'comer' ? 0.5 : 1;
      ui[k] = Math.min(50, Math.max(p, ui[k] + Number(d) * p));
      ui.msg = '';
    },
    'receita-comi': () => { ui.confirmar = true; ui.msg = ''; },
    'receita-nao': () => { ui.confirmar = false; },
    'receita-confirmar': () => {
      const r = receitaDe(ui.receita);
      if (!r) return;
      const reg = registroDeReceita(r, catalogoRegistro(), ui.comer, Date.now());
      if (!Object.keys(reg.itens).length) return;
      registrarHoje(reg);
      ui.confirmar = false;
      ui.msg = `Registrado no Hoje: ${fmt(ui.comer)} ${ui.comer > 1 ? 'porções' : 'porção'} (valores estimados). Dá para desfazer lá.`;
      scrollTo(0, 0);
    },
    'receita-refeicao': () => {
      const r = receitaDe(ui.receita);
      const e = estado();
      const id = idRefeicao(r);
      if ((e.refeicoes ?? []).some((x) => x.id === id)) {
        e.refeicoes = e.refeicoes.filter((x) => x.id !== id);
        for (const k of Object.keys(e.plano?.dias ?? {})) e.plano.dias[k] = e.plano.dias[k].filter((x) => x !== id);
        ui.msg = 'Tirada das refeições salvas.';
      } else {
        (e.refeicoes ??= []).push(refeicaoDaReceita(r, catalogo()));
        ui.msg = 'Salva nas refeições: aparece no Hoje e no plano da semana.';
      }
      persistir();
      scrollTo(0, 0);
    },
    'receita-comprar': () => {
      const r = receitaDe(ui.receita);
      const so = faltam(r, despensa()).length ? despensa() : null;
      const itens = itensDeCompra(r, ui.fazer, catalogo(), so);
      porNaLista(itens);
      ui.msg = `${plural(itens.length, 'ingrediente foi', 'ingredientes foram')} para a lista de compras.`;
      scrollTo(0, 0);
    },
    'receita-filtro': (el) => {
      const { k, v } = el.dataset;
      if (typeof ui.f[k] === 'boolean') ui.f[k] = !ui.f[k];
      else if (k === 'tempo') ui.f.tempo = Number(v);
      else ui.f[k] = ui.f[k] === v ? '' : v;
      ui.msg = '';
      if (k === 'tenho' && ui.f.tenho && !Object.keys(despensa()).length) ui.despensaAberta = true;
    },
    'receita-filtros': () => { ui.filtrosAbertos = !ui.filtrosAbertos; },
    'receita-filtros-limpar': () => { ui.f = { ...FILTROS_PADRAO, busca: ui.f.busca, tenho: ui.f.tenho, favoritas: ui.f.favoritas }; },
    'despensa-abrir': () => { ui.despensaAberta = !ui.despensaAberta; },
    despensa: (el) => { const d = despensa(); if (d[el.dataset.id]) delete d[el.dataset.id]; else d[el.dataset.id] = true; persistir(); },
    'despensa-limpar': () => { estado().despensa = {}; persistir(); },
    'ing-mais': () => { ui.form.ingredientes.push(ingVazio()); },
    'ing-tirar': (el) => { ui.form.ingredientes.splice(Number(el.dataset.i), 1); if (!ui.form.ingredientes.length) ui.form.ingredientes.push(ingVazio()); },
    'abrir-receitas': () => { ui.receita = null; ui.form = null; abrirVista('receitas'); },
    'abrir-compras': () => { ui.msgCompras = ''; abrirVista('compras'); },
  };

  // Digitação: guarda o rascunho a cada tecla, sem redesenhar (não fecha o teclado).
  function aoDigitar(el) {
    if (el.id === 'busca-receita') {
      ui.f.busca = el.value;
      document.getElementById('lista-receitas').innerHTML = listaReceitas();
      return;
    }
    if (!ui.form) return;
    if (el.dataset.rec) ui.form[el.dataset.rec] = el.value;
    if (el.dataset.ing) {
      const i = Number(el.dataset.ing);
      const x = ui.form.ingredientes[i];
      if (!x) return;
      x[el.dataset.k] = el.value;
      if (el.dataset.k !== 'nome') return;
      // O nome liga (ou não) a um alimento: atualiza só a unidade e o aviso da linha.
      const al = ligar(x.nome);
      const uns = unidadesIng(al);
      if (!uns.some(([u]) => u === x.un)) x.un = uns[0][0];
      document.querySelector(`select[data-ing="${i}"]`).innerHTML = opcoes(uns, x.un);
      document.querySelector(`[data-nota="${i}"]`).textContent = notaIng(x, al);
    }
  }
  function aoMudar(el) {
    if (el.dataset?.varias) {
      const id = el.dataset.varias;
      if (el.checked) ui.varias.sel[id] = receitaDe(id)?.porcoes ?? 1; else delete ui.varias.sel[id];
      render(); return true;
    }
    if (el.dataset?.gerar) { if (el.checked) delete ui.varias.tirar[el.dataset.gerar]; else ui.varias.tirar[el.dataset.gerar] = true; render(); return true; }
    if (el.dataset?.compra) { mudarC((c) => marcarItem(c, el.dataset.compra, el.checked)); render(); return true; }
    return Boolean(el.dataset?.rec || el.dataset?.ing || el.id === 'busca-receita' || ['form-compra', 'form-item', 'form-lista', 'form-despensa'].includes(el.form?.id));
  }
  function aoEnviar(form) {
    const f = new FormData(form);
    const dados = { nome: f.get('nome'), qtd: num(f.get('qtd') ?? ''), un: f.get('un'), cat: f.get('cat') };
    if (form.id === 'form-compra') {
      if (!String(dados.nome).trim()) { document.getElementById('compra-nome')?.focus(); return true; }
      mudarC((c) => adicionarItem(c, dados, ativos(), Date.now()));
      render();
      document.getElementById('compra-nome')?.focus(); // pronto para o próximo produto
    } else if (form.id === 'form-item') {
      const id = ui.editItem;
      mudarC((c) => {
        const antes = c.itens.find((x) => x.id === id);
        const novo = editarItem(c, id, dados, ativos());
        const item = novo.itens.find((x) => x.id === id);
        // Tira o habitual antigo (nome ou quantidade podem ter mudado) e põe o novo.
        const sem = antes && ehHabitual(novo, antes) ? alternarHabitual(novo, antes, Date.now()) : novo;
        return item && f.get('habitual') && !ehHabitual(sem, item) ? alternarHabitual(sem, item, Date.now()) : sem;
      });
      ui.editItem = null;
      render();
    } else if (form.id === 'form-lista') {
      const nome = String(f.get('nome') ?? '').trim();
      if (!nome) return true;
      mudarC((c) => salvarLista(c, nome, Date.now()));
      ui.msgCompras = `Lista “${nome}” salva.`;
      render();
    } else if (form.id === 'form-despensa') {
      estado().despensa = informarDespensa(despensa(), f.get('nome'), ativos());
      persistir(); render();
      document.getElementById('despensa-nome')?.focus();
    } else if (form.id === 'form-receita') { salvarForm(); render(); } else return false;
    return true;
  }

  return { ligado, telaCompras, telaReceitas, acoes, aoDigitar, aoMudar, aoEnviar, porNaLista };
}
