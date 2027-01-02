// Interface do app. Renderiza as telas com HTML simples e delega os eventos.
import { MACROS, FIBRA, VITAMINAS, MINERAIS, OUTROS, AMINOACIDOS, TODOS, CEREBRO, CAFEINA, CATEGORIAS } from './nutrientes.js';
import {
  calcularMetas, somarDia, status, contarNaMeta, sugestoes, gramasDe, resumoDia,
  metaAgua, avaliarCafeina, muitoAcucar, LIMITE_CAFEINA, TREINOS, INTENSIDADES,
  OBJETIVOS, perfilDoDia, PISO_DEFICIT,
} from './calculos.js';
import {
  CHECKIN, EXAMES, resultadosDe, preferidos, NUTRIENTES_PREFERIVEIS, MAX_PREFERIDOS, registrarPeso,
  diasDesdeUltimoPeso, variacaoPeso, relatorioSemana,
} from './bemestar.js';
import { carregar, salvar, importar, chaveData, dataDeChave, somarDias, PERFIL_PADRAO } from './armazenamento.js';
import { criarAcademia } from './academia-tela.js';
import {
  SEMANA, normalizarPlano, alternarRefeicao, copiarParaTodos, limparApagadas, nutrientesDoDia,
  custoDoDia, listaCompras, textoCompra, precoPorUnidade, reais,
} from './plano.js';
import { TIPOS, CARDAPIOS, refeicaoDe, jaSalvo } from './cardapios.js';
import { itemDeAlimento } from './compras.js';
import { criarCozinha, ESTIMATIVA } from './cozinha-tela.js';
import { registroDeReceita, receitaPronta } from './receitas.js';
import { VERSAO_APP } from './versao.js';
import { integracaoLigada } from './integracao.js';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS_LONGOS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const $main = document.getElementById('conteudo');
const $nav = document.getElementById('nav');

let est = carregar();
let padrao = [];
const ui = {
  aba: 'hoje', hoje: chaveData(), dia: chaveData(),
  analiseAberta: false, confirmar: null, form: false, histN: 14, erro: null, aviso: null,
  salvandoRefeicao: false, buscaAlimento: '',
  alimVista: 'cardapio', planoDia: new Date().getDay(), // Alimentos: 'cardapio' | 'receitas' | 'plano' | 'compras'
};

// ---------- utilidades ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function fmt(v) {
  v = Number(v) || 0;
  if (Math.abs(v) >= 100) return Math.round(v).toLocaleString('pt-BR');
  if (Math.abs(v) >= 1) return (Math.round(v * 10) / 10).toLocaleString('pt-BR');
  return (Math.round(v * 100) / 100).toLocaleString('pt-BR');
}
const num = (s) => Math.max(0, Number(String(s).trim().replace(',', '.')) || 0);
const pct = (v, m) => (m > 0 ? Math.max(0, Math.min(100, Math.round((v / m) * 100))) : 0);
// Plano da semana (refeições por dia da semana, compras e preços).
const plano = () => (est.plano?.dias && est.plano.precos && est.plano.comprados ? est.plano : (est.plano = normalizarPlano(est.plano)));
const persistir = () => { if (!salvar(est)) ui.aviso = 'Não foi possível salvar no aparelho.'; };

function todos() { return [...padrao, ...est.meus]; }
function ativos() { const r = new Set(est.removidos); return todos().filter((a) => !r.has(a.id)); }
function catalogo() { const m = {}; for (const a of todos()) m[a.id] = a; return m; }
function naLista(a) { return est.lista[a.id] ?? a.lista ?? true; }
function diaDe(chave) { return est.dias[chave] ?? { tipo: 'comum', itens: {}, base: {} }; }
function garantirDia(chave) {
  // Dia novo já nasce com a fase atual da dieta, para o histórico não mudar depois.
  const d = (est.dias[chave] ??= { tipo: 'comum', objetivo: est.perfil.objetivo, itens: {}, base: {} });
  d.itens ??= {}; d.base ??= {};
  return d;
}
function alimentoDoDia(dia, id) { return dia.base?.[id] ?? catalogo()[id]; }
const metasDo = (dia) => calcularMetas(perfilDoDia(est.perfil, dia), dia.tipo, dia.treino);
const faseDo = (dia) => dia.objetivo ?? est.perfil.objetivo ?? 'manter';

// Troca a fase da dieta. Em hoje, vale daqui para frente (perfil + hoje); em dia
// passado, só corrige aquele dia. Dias antigos sem fase gravada ficam com a anterior.
function mudarFase(v) {
  if (!OBJETIVOS[v]) return;
  const anterior = est.perfil.objetivo ?? 'manter';
  for (const d of Object.values(est.dias)) d.objetivo ??= anterior;
  if (ui.dia === ui.hoje) est.perfil = { ...est.perfil, objetivo: v };
  garantirDia(ui.dia).objetivo = v;
  persistir();
}
const prioridade = () => preferidos(est.preferidos);

// ---------- categorias ----------
function categoriaDe(a) {
  const c = a.categoria ?? catalogo()[a.id]?.categoria;
  return CATEGORIAS.some((x) => x.id === c) ? c : 'outros';
}
function agrupar(lista) {
  const grupos = new Map(CATEGORIAS.map((c) => [c.id, []]));
  for (const a of lista) grupos.get(categoriaDe(a)).push(a);
  return CATEGORIAS.filter((c) => grupos.get(c.id).length).map((c) => ({ ...c, itens: grupos.get(c.id) }));
}
// Seções recolhíveis; o estado fica salvo (chave com prefixo da tela: "hoje:" ou "alim:").
const fechada = (chave) => (est.categoriasFechadas ?? []).includes(chave);
function cabecalhoCategoria(chave, nome, info) {
  const f = fechada(chave);
  return `<button class="cat-cab" data-acao="categoria" data-cat="${esc(chave)}" aria-expanded="${!f}">
    <span class="cat-nome">${esc(nome)}</span><span class="suave">${esc(info)}</span>${icone(f ? ICONES.dir : ICONES.baixo, 18)}</button>`;
}

function nomeMedida(a, q) { return q === 1 ? a.medida.nome : a.medida.plural; }
function qtdTxt(a, q) {
  const nome = a.nome.charAt(0).toLowerCase() + a.nome.slice(1);
  if (!a.medida) return `${fmt(q)} g de ${nome}`;
  // Cápsulas e afins: o peso não diz nada, então não mostra os gramas.
  if (a.medida.gramas < 1) return `${fmt(q)} ${nomeMedida(a, q)} de ${nome}`;
  return `${fmt(q)} ${nomeMedida(a, q)} de ${nome} (${fmt(gramasDe(a, q))} g)`;
}
function porcaoInfo(a) {
  if (!a.medida) return { rotulo: 'por 100 g', fator: 1 };
  return { rotulo: `1 ${a.medida.nome} = ${fmt(a.medida.gramas)} g`, fator: a.medida.gramas / 100 };
}
function dataLonga(chave) {
  const d = dataDeChave(chave);
  return `${DIAS_LONGOS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}
function dataCurta(chave) {
  const d = dataDeChave(chave);
  return `${DIAS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function rotuloDia(chave) {
  const n = Math.round((dataDeChave(ui.hoje) - dataDeChave(chave)) / 86400000);
  if (n === 0) return 'Hoje';
  if (n === 1) return 'Ontem';
  return `Há ${n} dias`;
}

// Ícones do Renaissance (renaissance/icons) onde existe um equivalente; os outros
// seguem a mesma construção: grade de 24, traço de 1,5 e cantos retos.
const ICONES = {
  hoje: 'M4 6H20V20H4ZM4 10.5H20M8 3.5V8M16 3.5V8',
  analise: 'M5 20V11M12 20V4M19 20V13',
  historico: 'M4 12A8 8 0 1 0 20 12A8 8 0 1 0 4 12ZM12 7V12L15.5 14',
  alimentos: 'M8 6H20M8 12H20M8 18H20M4 6H5M4 12H5M4 18H5',
  perfil: 'M8 8A4 4 0 1 0 16 8A4 4 0 1 0 8 8ZM4 21C4 17 8 15 12 15S20 17 20 21',
  academia: 'M6 7V17M18 7V17M3 10V14M21 10V14M6 12H18',
  esq: 'M14.5 5L7.5 12L14.5 19',
  dir: 'M9.5 5L16.5 12L9.5 19',
  baixo: 'M5 9L12 16L19 9',
};
const icone = (d, t = 20) => `<svg class="ren-icon" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${d}"/></svg>`;
// Símbolo oficial (renaissance/marca/simbolo.svg), embutido para herdar a cor do tema.
const SIMBOLO = '<path fill="none" stroke="currentColor" stroke-width="3" stroke-miterlimit="8" d="M13 26H51C51 38 43 45 32 45C21 45 13 38 13 26ZM32 45V56M21 56H43M14.5 34C7 34 5 26 9 20M49.5 34C57 34 59 26 55 20"/><circle fill="currentColor" cx="32" cy="14" r="4.5"/>';
const simbolo = (classe) => `<svg class="${classe}" viewBox="0 0 64 64" aria-hidden="true">${SIMBOLO}</svg>`;

const TXT_STATUS = { ok: 'na referência', perto: 'perto', baixo: 'abaixo', acima: 'acima do limite' };

// ---------- pedaços de tela ----------
function linhaNutriente(n, tot, metas) {
  const v = tot[n.k], m = metas[n.k];
  if (n.semMeta) {
    return `<div class="nutri"><div class="nutri-topo"><span class="nutri-nome">${n.nome}<span class="nutri-dica">${n.dica}</span></span>
      <span class="nutri-valor">${fmt(v)} ${n.u}</span></div></div>`;
  }
  const st = status(v, m, n.limite);
  const txt = n.limite && st === 'ok' ? 'dentro do limite' : TXT_STATUS[st];
  return `<div class="nutri">
    <div class="nutri-topo"><span class="nutri-nome">${n.nome} <span class="st st-${st}">· ${txt}</span>${n.dica ? `<span class="nutri-dica">${n.dica}</span>` : ''}</span>
    <span class="nutri-valor">${fmt(v)} / ${fmt(m)} ${n.u}</span></div>
    <div class="barra"><span class="b-${st}" style="width:${pct(v, m)}%"></span></div></div>`;
}

function gruposAnalise(tot, metas) {
  const c = contarNaMeta(tot, metas);
  const vit = VITAMINAS.filter((n) => status(tot[n.k], metas[n.k]) === 'ok').length;
  const min = MINERAIS.filter((n) => !n.limite && status(tot[n.k], metas[n.k]) === 'ok').length;
  const comMeta = OUTROS.filter((n) => !n.semMeta);
  const out = comMeta.filter((n) => status(tot[n.k], metas[n.k]) === 'ok').length;
  const grupo = (titulo, cont, lista) => `<section class="cartao">
      <div class="cartao-topo"><h2>${titulo}</h2><span class="suave">${cont}</span></div>
      ${lista.map((n) => linhaNutriente(n, tot, metas)).join('')}</section>`;
  return [
    grupo('Energia e macros', '', [...MACROS, FIBRA]),
    grupo('Vitaminas', `${vit} de ${VITAMINAS.length} na referência`, VITAMINAS),
    grupo('Minerais', `${min} de ${MINERAIS.length - 1} na referência`, MINERAIS),
    grupo('Ômega-3 e outros', `${out} de ${comMeta.length} na referência`, OUTROS),
    grupo('Aminoácidos essenciais', `${c.aminos} de ${c.aminosTotal} na referência`, AMINOACIDOS),
  ].join('');
}

function cabecalhoDia() {
  const passado = ui.dia !== ui.hoje;
  return `<div class="cab-dia">
      <button class="seta" data-acao="dia-anterior" aria-label="Dia anterior">${icone(ICONES.esq)}</button>
      <div class="cab-dia-txt"><p class="rotulo">${rotuloDia(ui.dia)}</p><h1>${dataLonga(ui.dia)}</h1></div>
      <button class="seta" data-acao="dia-proximo" aria-label="Próximo dia" ${passado ? '' : 'disabled'}>${icone(ICONES.dir)}</button>
    </div>
    ${passado ? `<section class="faixa faixa-aviso">
      <span>Você está vendo um dia passado. Pode corrigir as quantidades e o tipo do dia, e o histórico se atualiza na hora.</span>
      <button class="btn btn-primario" data-acao="voltar-hoje">Voltar para hoje</button></section>` : ''}`;
}

// ---------- foco mental: cérebro, água, cafeína, energia ----------
const NOMES_CURTOS = { epadha: 'Ômega-3 EPA+DHA', b9: 'Folato', vitD: 'Vitamina D', b12: 'Vitamina B12' };

function avisoAcucar(tot) {
  if (!muitoAcucar(tot)) return '';
  return `<section class="faixa faixa-info"><strong>Açúcares do dia: ${fmt(tot.acucar)} g</strong>
    <span>São ${Math.round((tot.acucar * 400) / tot.kcal)}% das calorias registradas até agora, contando os naturais de frutas e leite. Fibra e proteína ajudam na saciedade. É só informação: o app não mede glicose.</span></section>`;
}

function cartaoCerebro(tot, metas) {
  const itens = CEREBRO.map((k) => TODOS.find((n) => n.k === k));
  const ok = itens.filter((n) => status(tot[n.k], metas[n.k]) === 'ok').length;
  return `<button class="cartao cartao-cerebro" data-acao="aba" data-aba="analise">
    <span class="cartao-topo"><strong>Cérebro</strong><span class="suave">${ok} de ${itens.length} na referência</span></span>
    <span class="grade-cerebro">${itens.map((n) => {
      const st = status(tot[n.k], metas[n.k]);
      return `<span class="mini"><span>${NOMES_CURTOS[n.k] ?? n.nome} <span class="st st-${st}">${pct(tot[n.k], metas[n.k])}%</span></span>
        <span class="barra barra-fina"><span class="b-${st}" style="width:${pct(tot[n.k], metas[n.k])}%"></span></span></span>`;
    }).join('')}</span>
    <span class="suave">Nutrientes que participam do funcionamento normal do sistema nervoso. Passar da referência não melhora o foco.</span>
  </button>`;
}

function cartaoAgua(dia) {
  const ml = Number(dia.agua) || 0;
  const meta = metaAgua(est.perfil, dia.tipo, dia.treino);
  return `<section class="cartao">
    <div class="cartao-topo"><strong>Água</strong><span class="nutri-valor">${fmt(ml / 1000)} / ${fmt(meta / 1000)} L</span></div>
    <div class="barra"><span class="b-${status(ml, meta)}" style="width:${pct(ml, meta)}%"></span></div>
    <div class="acoes-agua">
      <button class="btn btn-contorno" data-acao="agua" data-ml="-250" aria-label="Tirar um copo de água" ${ml <= 0 ? 'disabled' : ''}>−</button>
      <button class="btn btn-contorno" data-acao="agua" data-ml="250" aria-label="Mais um copo de 250 ml">+ 250 ml</button>
      <button class="btn btn-contorno" data-acao="agua" data-ml="500" aria-label="Mais uma garrafa de 500 ml">+ 500 ml</button>
    </div>
  </section>`;
}

function cartaoCafeina(dia) {
  const ate = est.perfil.cafeinaAte ?? PERFIL_PADRAO.cafeinaAte;
  const entradas = dia.cafeina ?? [];
  const { total, acima, tardias } = avaliarCafeina(entradas, ate);
  const nomeDe = (id) => CAFEINA.find((c) => c.id === id)?.nome ?? 'Cafeína';
  const st = acima ? 'acima' : 'ok';
  return `<section class="cartao">
    <div class="cartao-topo"><strong>Cafeína</strong><span class="nutri-valor">${fmt(total)} / ${LIMITE_CAFEINA} mg</span></div>
    <div class="barra"><span class="b-${total ? st : 'vazio'}" style="width:${pct(total, LIMITE_CAFEINA)}%"></span></div>
    ${entradas.length ? `<div class="pills">${entradas.map((e, i) => `<button class="pill pill-remover" data-acao="cafeina-remover" data-i="${i}" aria-label="Remover ${nomeDe(e.id)}">
      ${nomeDe(e.id)}${e.hora ? ' · ' + e.hora : ''} ×</button>`).join('')}</div>` : ''}
    ${tardias.length ? `<p class="st-baixo">Cafeína depois das ${ate}h (${tardias.map((e) => e.hora).join(', ')}) pode atrapalhar o sono de algumas pessoas: em média, metade dela ainda está no corpo cerca de 5 horas depois.</p>` : ''}
    ${acima ? '<p class="st-acima">Passou de 400 mg, a referência diária da EFSA para adultos saudáveis (na gravidez, 200 mg).</p>' : ''}
    <div class="pills">${CAFEINA.map((c) => `<button class="pill" data-acao="cafeina" data-id="${c.id}">+ ${c.nome} <span class="suave">${c.mg} mg</span></button>`).join('')}</div>
  </section>`;
}

// ---------- bem-estar: treino, check-in, peso, refeições, relatório, exames ----------
function cartaoTreino(dia, metas) {
  if (dia.tipo !== 'treino') return '';
  const t = dia.treino ?? {};
  const min = Number(t.minutos) || 0;
  return `<section class="cartao">
    <div class="cartao-topo"><strong>Treino</strong>
      <span class="suave">${min ? `+${fmt(metas.exercicio)} kcal de exercício` : 'sem detalhes: acréscimo padrão'}</span></div>
    <div class="pills" role="group" aria-label="Modalidade">${TREINOS.map((x) => `<button class="pill" data-acao="treino" data-k="modalidade" data-v="${x.id}" aria-pressed="${(t.modalidade ?? 'musculacao') === x.id}">${x.nome}</button>`).join('')}</div>
    <div class="perfil-linha"><span>Duração</span><div class="stepper">
      <button class="passo" data-acao="treino-min" data-d="-10" aria-label="Menos 10 minutos">−</button>
      <label class="qtd qtd-perfil"><input type="text" inputmode="numeric" value="${min}" data-treino-min aria-label="Duração do treino em minutos"><span class="qtd-un">min</span></label>
      <button class="passo" data-acao="treino-min" data-d="10" aria-label="Mais 10 minutos">+</button></div></div>
    <div class="pills" role="group" aria-label="Intensidade">${INTENSIDADES.map(([v, n]) => `<button class="pill" data-acao="treino" data-k="intensidade" data-v="${v}" aria-pressed="${(t.intensidade ?? 'moderada') === v}">${n}</button>`).join('')}</div>
  </section>`;
}

function cartaoCheckin(dia) {
  const c = dia.checkin ?? {};
  const escala = (x) => `<div class="checkin-linha"><span>${x.nome}</span><div class="escala" role="group" aria-label="${x.nome}">
    ${[1, 2, 3, 4, 5].map((v) => `<button data-acao="checkin" data-k="${x.k}" data-v="${v}" aria-pressed="${c[x.k] === v}">${v}</button>`).join('')}</div></div>`;
  return `<section class="cartao">
    <div class="cartao-topo"><strong>Check-in do dia</strong><span class="suave">1 = ruim · 5 = ótimo</span></div>
    <div class="perfil-linha"><span>Horas de sono</span><div class="stepper">
      <button class="passo" data-acao="sono" data-d="-0.5" aria-label="Menos meia hora de sono">−</button>
      <label class="qtd qtd-perfil"><input type="text" inputmode="decimal" value="${c.sono ? fmt(c.sono) : ''}" placeholder="—" data-sono aria-label="Horas de sono"><span class="qtd-un">horas</span></label>
      <button class="passo" data-acao="sono" data-d="0.5" aria-label="Mais meia hora de sono">+</button></div></div>
    ${CHECKIN.map(escala).join('')}
  </section>`;
}

function campoPeso() {
  return `<div class="acoes"><label class="campo campo-inline"><input type="text" inputmode="decimal" id="peso-hoje" placeholder="${fmt(est.perfil.peso)}" aria-label="Peso de hoje em kg"></label>
    <span>kg</span><button class="btn btn-primario" data-acao="registrar-peso">Registrar</button></div>`;
}

function faixaPeso() {
  if (ui.dia !== ui.hoje || est.lembretePeso === false) return '';
  const n = diasDesdeUltimoPeso(est.pesos ?? [], ui.hoje);
  if (n < 7) return '';
  return `<section class="faixa faixa-info"><strong>${Number.isFinite(n) ? `Pesagem da semana (a última foi há ${n} dias)` : 'Registrar o peso, se quiser'}</strong>
    <span>As estimativas usam o peso mais recente.</span>${campoPeso()}
    <button class="btn btn-link" data-acao="lembrete-peso">Não lembrar mais</button></section>`;
}

// O que entrou no dia a partir de receitas: avisa que é estimativa e deixa desfazer.
function cartaoReceitasDoDia(dia) {
  const rs = dia.receitas ?? [];
  if (!rs.length) return '';
  return `<section class="cartao"><div class="cartao-topo"><h2>Receitas registradas</h2><span class="estimado">valores estimados</span></div>
    ${rs.map((r) => `<div class="registrada"><span class="item-txt"><strong>${esc(r.nome)}</strong><span class="suave">${fmt(r.porcoes)} ${r.porcoes > 1 ? 'porções' : 'porção'} · ≈ ${fmt(r.kcal)} kcal${r.ajustado ? ' · quantidade ajustada' : ''}</span></span>
      <button class="btn btn-link" data-acao="receita-desfazer" data-id="${esc(r.id)}" aria-label="Desfazer o registro de ${esc(r.nome)}">Desfazer</button></div>`).join('')}
    <span class="suave">Já estão somadas no dia. ${ESTIMATIVA}</span></section>`;
}

// Botão "+ Plano de hoje": marca de uma vez as refeições planejadas para o dia da semana.
function refeicoesPlanejadas(chave) {
  const d = dataDeChave(chave).getDay();
  return (plano().dias[d] || []).map((id) => (est.refeicoes ?? []).find((r) => r.id === id)).filter(Boolean);
}
function planoDoDiaTxt() {
  const refs = refeicoesPlanejadas(ui.dia);
  if (!refs.length) return '';
  return `<button class="btn btn-contorno btn-largo" data-acao="usar-plano">+ Plano de ${ui.dia === ui.hoje ? 'hoje' : 'do dia'}: ${esc(refs.map((r) => r.nome).join(', '))}</button>`;
}

function blocoRefeicoes(dia) {
  const refs = est.refeicoes ?? [];
  const ids = Object.keys(dia.itens ?? {});
  const cat = catalogo();
  let corpo = '';
  if (ui.salvandoRefeicao) {
    corpo = `<form class="cartao form" id="form-refeicao">
      <label class="campo"><span>Nome da refeição</span><input type="text" name="nome" required placeholder="Ex.: Café da manhã"></label>
      <span class="suave">Itens marcados hoje (desmarque o que não faz parte):</span>
      ${ids.map((id) => { const a = alimentoDoDia(dia, id) ?? cat[id]; return a ? `<label class="check"><input type="checkbox" name="item" value="${esc(id)}" checked> ${esc(qtdTxt(a, Number(dia.itens[id])))}</label>` : ''; }).join('')}
      <div class="acoes"><button type="button" class="btn btn-contorno" data-acao="refeicao-cancelar">Cancelar</button>
        <button type="submit" class="btn btn-primario">Salvar refeição</button></div></form>`;
  } else if (ids.length) {
    corpo = '<button class="btn btn-contorno" data-acao="refeicao-salvar">Salvar o que marquei como refeição</button>';
  }
  const chave = 'hoje:refeicoes';
  return `<section class="categoria">
    ${cabecalhoCategoria(chave, 'Refeições', refs.length ? `${refs.length} salva${refs.length > 1 ? 's' : ''} · um toque marca tudo` : 'nenhuma salva')}
    ${fechada(chave) ? '' : `${planoDoDiaTxt()}${refs.length ? `<div class="pills">${refs.map((r) => `<button class="pill" data-acao="usar-refeicao" data-id="${esc(r.id)}">+ ${esc(r.nome)}</button>`).join('')}</div>`
      : '<p class="suave">Marque o que comeu numa refeição e salve para repetir com um toque.</p>'}
    ${corpo}`}</section>`;
}

function textoAjuste(a, r) {
  const pctTxt = (v) => `${Math.round(v * 100)}%`;
  switch (a.tipo) {
    case 'sono': return `Sono: média de ${fmt(a.valor)} h nos dias anotados. A maioria dos adultos precisa de 7 h ou mais (AASM).`;
    case 'proteina': return `Proteína: média de ${pctTxt(a.valor)} da referência. Se quiser subir, uma fonte em cada refeição ajuda (ovos, frango, iogurte, feijão).`;
    case 'agua': return `Água: média de ${pctTxt(a.valor)} da referência, que dá cerca de ${Math.round(a.meta / 500)} garrafas de 500 ml por dia. A sede e a água dos alimentos também contam.`;
    case 'cafeina': return `Cafeína depois das ${a.ate}h em ${a.valor} dias. Se o sono andar ruim, experimente tomar o último café mais cedo.`;
    case 'acucar': return `Em ${a.valor} dias, boa parte das calorias registradas veio de açúcares. Fibra e proteína junto ajudam na saciedade.`;
    default: {
      const c = a.cronico;
      const base = `${c.nome}: abaixo da referência em ${c.dias} de ${r.diasRegistrados} dias registrados.`;
      if (!a.sugestao) return `${base} Seu cardápio não tem boa fonte; exemplos: ${a.ideia}.`;
      return `${base} Uma opção: ${qtdTxt(a.sugestao.alimento, a.sugestao.qtd)}${a.sugestao.parcial ? ` (cobre parte; outras fontes: ${a.ideia})` : ''}.`;
    }
  }
}

function cartaoRelatorio() {
  const r = relatorioSemana({
    dias: est.dias, catalogo: catalogo(), perfil: est.perfil, alimentos: ativos(),
    prioridade: prioridade(), pesos: est.pesos ?? [], hoje: ui.hoje,
  });
  if (!r.diasRegistrados && !r.diasCheckin) {
    return `<section class="cartao"><h2>Relatório da semana</h2><p class="suave">Quando houver dias registrados, o resumo dos últimos 7 dias aparece aqui.</p></section>`;
  }
  const p = (v) => (v === null ? '—' : `${Math.round(v * 100)}%`);
  const n = (v) => (v === null ? '—' : fmt(v));
  const stat = (rot, val) => `<div class="stat"><span class="stat-val">${val}</span><span class="suave">${rot}</span></div>`;
  const ck = r.checkin;
  const peso = r.pesoVariacao === null ? '—' : `${r.pesoVariacao > 0 ? '+' : ''}${fmt(r.pesoVariacao)} kg`;
  return `<section class="cartao">
    <div class="cartao-topo"><h2>Relatório da semana</h2><span class="suave">${r.diasRegistrados} de 7 dias registrados</span></div>
    <div class="stats">
      ${stat('Calorias', p(r.kcal))}${stat('Proteína', p(r.prot))}${stat('Água', p(r.agua))}
      ${stat('Sono', ck.sono === null ? '—' : `${n(ck.sono)} h`)}${stat('Energia', n(ck.energia))}${stat('Foco', n(ck.foco))}
      ${stat('Humor', n(ck.humor))}${stat('Treinos', `${r.treinos}${r.minutosTreino ? ` · ${r.minutosTreino} min` : ''}`)}${stat('Peso (7 dias)', peso)}
    </div>
    ${r.cronicos.length ? `<div><strong>Abaixo da referência na maior parte dos dias registrados</strong>
      <div class="pills pills-info">${r.cronicos.slice(0, 8).map((c) => `<span class="tag ${c.preferido || c.cerebro ? 'tag-cerebro' : ''}">${c.nome} · ${c.dias}/${r.diasRegistrados}</span>`).join('')}</div></div>` : ''}
    ${r.ajustes.length ? `<div class="ajustes"><strong>Ideias para a próxima semana, se quiser</strong>
      <ol>${r.ajustes.map((a) => `<li>${esc(textoAjuste(a, r))}</li>`).join('')}</ol>
      <p class="suave">Contas sobre o que foi registrado, não avaliação de saúde. Dia sem registro completo puxa a média para baixo.</p></div>`
      : '<p class="st-ok">Nada a comentar nesta semana.</p>'}
  </section>`;
}

function graficoPeso(pesos) {
  const ult = pesos.slice(-12);
  if (ult.length < 2) return '';
  const W = 300, H = 110, pad = 14;
  const kgs = ult.map((x) => x.kg);
  const min = Math.min(...kgs) - 0.5, max = Math.max(...kgs) + 0.5;
  const x = (i) => pad + (i * (W - 2 * pad)) / (ult.length - 1);
  const y = (kg) => H - pad - ((kg - min) / (max - min)) * (H - 2 * pad);
  const pts = ult.map((v, i) => `${x(i).toFixed(1)},${y(v.kg).toFixed(1)}`).join(' ');
  return `<svg class="grafico-peso" viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso nos últimos registros, de ${fmt(ult[0].kg)} a ${fmt(ult.at(-1).kg)} kg">
    <polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${ult.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v.kg).toFixed(1)}" r="3.5" fill="currentColor"/>`).join('')}
  </svg>
  <div class="grafico-peso-rotulos"><span>${dataCurta(ult[0].data)} · ${fmt(ult[0].kg)} kg</span><span>${dataCurta(ult.at(-1).data)} · ${fmt(ult.at(-1).kg)} kg</span></div>`;
}

function cartaoPeso() {
  const pesos = est.pesos ?? [];
  const ult = pesos.at(-1);
  const v7 = variacaoPeso(pesos, 7), v30 = variacaoPeso(pesos, 30);
  const sinal = (v) => (v === null ? '—' : `${v > 0 ? '+' : ''}${fmt(v)} kg`);
  return `<section class="cartao">
    <div class="cartao-topo"><h2>Peso</h2><span class="suave">${ult ? `${fmt(ult.kg)} kg em ${dataCurta(ult.data)}` : 'sem registros'}</span></div>
    ${graficoPeso(pesos)}
    ${pesos.length >= 2 ? `<div class="stats stats-2">
      <div class="stat"><span class="stat-val">${sinal(v7)}</span><span class="suave">em 7 dias</span></div>
      <div class="stat"><span class="stat-val">${sinal(v30)}</span><span class="suave">em 30 dias</span></div></div>` : ''}
    <span class="suave">Para comparar, ajuda pesar sempre no mesmo horário. As estimativas usam o peso mais recente; variações de 1 a 2 kg de um dia para outro costumam ser água.</span>
    ${campoPeso()}
  </section>`;
}

function cartaoExames() {
  const ex = est.exames ?? [];
  const hoje = ui.hoje;
  const data = (d) => d.split('-').reverse().join('/');
  const linhas = EXAMES.map((d) => {
    const rs = resultadosDe(ex, d.k);
    if (!rs.length) return '';
    return `<div class="exame-linha"><strong>${d.nome}</strong><div class="exame-valor">${rs.map((u) => `<span>${fmt(u.valor)} ${d.u} <span class="suave">${data(u.data)}</span>
        <button class="btn btn-texto-perigo btn-mini" data-acao="exame-apagar" data-k="${d.k}" data-data="${u.data}" aria-label="Apagar o resultado de ${d.nome} de ${data(u.data)}">apagar</button></span>`).join('')}</div></div>`;
  }).join('');
  return `<section class="cartao">
    <h2>Exames de sangue</h2>
    <p class="suave">Um caderno para os seus números. O app não diz se estão altos ou baixos e não muda as sugestões por causa deles: a leitura é do laboratório e do seu médico.</p>
    ${linhas || '<p class="suave">Nenhum resultado anotado.</p>'}
    <form class="form" id="form-exame">
      <div class="grade-2">
        <label class="campo"><span>Exame</span><select name="k">${EXAMES.map((d) => `<option value="${d.k}">${d.nome} (${d.u})</option>`).join('')}</select></label>
        <label class="campo"><span>Resultado</span><input type="text" inputmode="decimal" name="valor" required placeholder="Ex.: 28"></label>
      </div>
      <label class="campo"><span>Data do exame</span><input type="date" name="data" value="${hoje}" max="${hoje}" required></label>
      <button type="submit" class="btn btn-primario">Salvar resultado</button>
    </form>
  </section>`;
}

function cartaoPreferidos() {
  const atuais = prioridade();
  return `<section class="cartao">
    <div class="cartao-topo"><h2>Ver primeiro na Análise</h2><span class="suave">${atuais.length ? `${atuais.length} de ${MAX_PREFERIDOS}` : 'opcional'}</span></div>
    <p class="suave">Escolha até ${MAX_PREFERIDOS} nutrientes para aparecerem antes nas sugestões, por gosto seu ou porque seu médico ou nutricionista pediu.</p>
    <details ${ui.prefAberto ? 'open' : ''}><summary data-acao="pref-abrir">${atuais.length ? esc(NUTRIENTES_PREFERIVEIS.filter((n) => atuais.includes(n.k)).map((n) => n.nome).join(', ')) : 'Escolher nutrientes'}</summary>
      <div class="pills">${NUTRIENTES_PREFERIVEIS.map((n) => `<button class="pill" data-acao="preferido" data-k="${n.k}" aria-pressed="${atuais.includes(n.k)}" ${!atuais.includes(n.k) && atuais.length >= MAX_PREFERIDOS ? 'disabled' : ''}>${n.nome}</button>`).join('')}</div></details>
  </section>`;
}

// ---------- telas ----------
const normalizarBusca = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function registroAlimentos(dia) {
  const consulta = normalizarBusca(ui.buscaAlimento);
  const disponiveis = ativos();
  const lista = new Map(disponiveis.filter((a) => consulta || naLista(a)).map((a) => [a.id, a]));
  const cat = catalogo();
  for (const id of Object.keys(dia.itens ?? {})) {
    const a = dia.base?.[id] ?? cat[id];
    if (a) lista.set(id, a);
  }

  const linhaItem = (a) => {
    const q = Number(dia.itens?.[a.id]) || 0;
    const p = porcaoInfo(a);
    const unidade = a.medida ? a.medida.nome : 'gramas';
    return `<div class="item ${q > 0 ? 'item-ativo' : ''}">
      <div class="item-txt"><span class="item-nome">${esc(a.nome)}</span>
        <span class="item-sub">${esc(p.rotulo)} · ${fmt(a.n.kcal * p.fator)} kcal · ${fmt(a.n.prot * p.fator)} g prot.</span></div>
      <div class="stepper">
        <button class="passo" data-acao="menos" data-id="${esc(a.id)}" aria-label="Menos ${esc(a.nome)}">−</button>
        <label class="qtd"><input type="text" inputmode="decimal" value="${fmt(q)}" data-qtd="${esc(a.id)}" aria-label="Quantidade de ${esc(a.nome)} em ${esc(unidade)}">
          <span class="qtd-un">${esc(unidade)}</span>
          ${a.medida ? `<span class="qtd-g">= ${fmt(gramasDe(a, q))} g</span>` : ''}</label>
        <button class="passo passo-mais" data-acao="mais" data-id="${esc(a.id)}" aria-label="Mais ${esc(a.nome)}">+</button>
      </div></div>`;
  };
  if (consulta) {
    const resultados = [...lista.values()].filter((a) => normalizarBusca(a.nome).includes(consulta));
    return resultados.length
      ? `<div class="lista">${resultados.map(linhaItem).join('')}</div>`
      : '<p class="vazio" role="status">Nenhum alimento encontrado.</p>';
  }

  // Cada dia com quantidade positiva conta como um uso, qualquer que seja a porção.
  const usos = new Map();
  for (let n = 1; n <= 14; n++) {
    const itens = diaDe(somarDias(ui.hoje, -n)).itens ?? {};
    for (const [id, qtd] of Object.entries(itens)) {
      if (Number(qtd) > 0) usos.set(id, (usos.get(id) ?? 0) + 1);
    }
  }
  const ordenada = [...lista.values()].sort((a, b) => (usos.get(b.id) ?? 0) - (usos.get(a.id) ?? 0));
  const grupos = agrupar(ordenada).map((g) => {
    const chave = `hoje:${g.id}`;
    const marcados = g.itens.filter((a) => (Number(dia.itens?.[a.id]) || 0) > 0).length;
    return `<section class="categoria">
      ${cabecalhoCategoria(chave, g.nome, marcados ? `${marcados} marcado${marcados > 1 ? 's' : ''}` : `${g.itens.length} ite${g.itens.length > 1 ? 'ns' : 'm'}`)}
      ${fechada(chave) ? '' : `<div class="lista">${g.itens.map(linhaItem).join('')}</div>`}</section>`;
  }).join('');

  return grupos || '<p class="vazio">Sua lista rápida está vazia. Coloque alimentos nela pela aba Alimentos.</p>';
}

// Quando o déficit foi suavizado (ver PISO_DEFICIT em calculos.js), diz por quê.
function notaProtecao(metas) {
  if (metas.protegido === 'imc') return ' Com o peso e a altura informados, o app não aplica déficit; se a ideia é emagrecer, converse com um profissional.';
  if (metas.protegido === 'piso') return ` O app não propõe menos de ${fmt(Math.min(metas.kcal, PISO_DEFICIT[est.perfil.sexo] ?? PISO_DEFICIT.M))} kcal por dia.`;
  return '';
}

function telaHoje() {
  const dia = diaDe(ui.dia);
  const metas = metasDo(dia);
  const tot = somarDia(dia, catalogo());
  const c = contarNaMeta(tot, metas);
  const sodio = status(tot.na, metas.na, true) === 'ok' ? 'dentro do limite' : 'acima do limite';
  const resto = metas.kcal - tot.kcal;
  return `<div class="tela">
    <div class="marca-linha">${simbolo('ren-symbol')}<span>Ambrosia</span></div>
    ${cabecalhoDia()}
    ${!est.perfilDefinido ? `<section class="faixa faixa-info"><span>As estimativas usam dados de exemplo. Para ficarem suas, coloque peso, altura e idade no Perfil.</span>
      <button class="btn btn-contorno" data-acao="aba" data-aba="perfil">Abrir perfil</button></section>` : ''}
    ${faixaPeso()}
    <div class="seg" role="group" aria-label="Tipo de dia">
      <button data-acao="tipo" data-tipo="treino" aria-pressed="${dia.tipo === 'treino'}">Dia de treino</button>
      <button data-acao="tipo" data-tipo="comum" aria-pressed="${dia.tipo === 'comum'}">Dia comum</button>
    </div>
    <div class="seg seg-3" role="group" aria-label="Fase da dieta">
      ${Object.entries(OBJETIVOS).map(([k, o]) => `<button data-acao="fase" data-v="${k}" aria-pressed="${faseDo(dia) === k}">${o.nome}</button>`).join('')}
    </div>
    <p class="suave fase-resumo">${OBJETIVOS[faseDo(dia)].resumo} Proteína: ${fmt(metas.prot)} g hoje.${notaProtecao(metas)}</p>
    ${cartaoTreino(dia, metas)}
    <section class="cartao">
      <div class="kcal-topo"><div><span class="suave">Calorias</span>
        <div class="kcal-num">${fmt(tot.kcal)} <span>/ ${fmt(metas.kcal)} kcal</span></div></div>
        <span class="kcal-resto">${resto >= 0 ? 'restam ' + fmt(resto) : fmt(-resto) + ' acima da estimativa'}</span></div>
      <div class="barra barra-grossa"><span class="b-${status(tot.kcal, metas.kcal)}" style="width:${pct(tot.kcal, metas.kcal)}%"></span></div>
      ${MACROS.slice(1).map((n) => `<div class="nutri"><div class="nutri-topo"><span class="nutri-nome">${n.nome}</span>
        <span class="nutri-valor">${fmt(tot[n.k])} / ${fmt(metas[n.k])} g</span></div>
        <div class="barra"><span class="b-${status(tot[n.k], metas[n.k])}" style="width:${pct(tot[n.k], metas[n.k])}%"></span></div></div>`).join('')}
    </section>
    ${avisoAcucar(tot)}
    ${cartaoCerebro(tot, metas)}
    ${cartaoAgua(dia)}
    ${cartaoCafeina(dia)}
    ${cartaoCheckin(dia)}
    <button class="cartao cartao-link" data-acao="aba" data-aba="analise">
      <span class="cartao-link-txt"><strong>Micronutrientes e aminoácidos</strong>
        <span class="suave">Vitaminas, minerais, ômega-3 e outros: ${c.micros} de ${c.microsTotal} na referência · sódio ${sodio}</span>
        <span class="suave">Aminoácidos essenciais: ${c.aminos} de ${c.aminosTotal} na referência</span></span>
      <span class="acento">Ver tudo ${icone(ICONES.dir, 18)}</span>
    </button>
    <div class="titulo-secao"><h2>O que comi</h2></div>
    <label class="campo"><span>Buscar alimento</span>
      <input type="search" id="busca-alimento" placeholder="Digite o nome" value="${esc(ui.buscaAlimento)}">
    </label>
    ${ui.dia === ui.hoje ? '<button class="btn btn-contorno btn-largo" data-acao="copiar-ontem">Copiar de ontem</button>' : ''}
    ${cartaoReceitasDoDia(dia)}
    ${blocoRefeicoes(dia)}
    <div class="pilha" id="registro-alimentos">${registroAlimentos(dia)}</div>
    <button class="btn btn-contorno btn-largo" data-acao="alternar-analise" aria-expanded="${ui.analiseAberta}">
      ${ui.analiseAberta ? 'Ocultar análise completa' : 'Mostrar análise completa'}</button>
    ${ui.analiseAberta ? `<div class="pilha">${gruposAnalise(tot, metas)}</div>` : ''}
    <p class="rodape">Tudo fica salvo neste aparelho. Amanhã o app abre num dia novo, zerado.</p>
  </div>`;
}

function telaAnalise() {
  const dia = diaDe(ui.dia);
  const metas = metasDo(dia);
  const tot = somarDia(dia, catalogo());
  const prio = prioridade();
  const { lista, plano } = sugestoes(tot, metas, ativos().map((a) => dia.base?.[a.id] ?? a), prio);
  const temRegistro = tot.kcal > 0;
  const cat = catalogo();

  const qtdPlano = { ...(dia.itens ?? {}) };
  for (const [id, q] of Object.entries(plano)) qtdPlano[id] = (Number(qtdPlano[id]) || 0) + q;
  const tot2 = somarDia({ ...dia, itens: qtdPlano }, cat);
  const c2 = contarNaMeta(tot2, metas);
  const kcalPlano = tot2.kcal - tot.kcal;
  const restam = Math.max(0, metas.kcal - tot.kcal);

  const planoHtml = Object.entries(plano).map(([id, q]) => {
    const a = dia.base?.[id] ?? cat[id];
    const p = porcaoInfo(a);
    return `<div class="plano-item"><span>${esc(qtdTxt(a, q))}<br><span class="suave">+${fmt(a.n.kcal * p.fator * (a.medida ? q : q / 100))} kcal</span></span>
      <button class="btn btn-pequeno" data-acao="comer" data-id="${esc(id)}" data-qtd="${q}">Comi</button></div>`;
  }).join('');

  const sugHtml = lista.map(({ alvo, sugestao: s }) => `<div class="sug">
      <div class="sug-topo"><strong>${alvo.nome}${alvo.preferido ? ' <span class="tag tag-preferido">escolhido</span>' : ''}${alvo.cerebro ? ' <span class="tag tag-cerebro">cérebro</span>' : ''}</strong><span class="st-baixo">${fmt(alvo.falta)} ${alvo.u} até a referência</span></div>
      ${s ? `<span>Uma opção: ${esc(qtdTxt(s.alimento, s.qtd))}</span>
        <span class="suave">dá ${fmt(s.fornece)} ${alvo.u}${s.parcial ? ', cobre só uma parte' : ' e chega à referência'}</span>
        ${s.parcial ? `<span class="suave">Outras fontes, que dá para cadastrar: ${alvo.ideia}.</span>` : ''}`
      : `<span class="suave">Nenhum alimento do seu cardápio é boa fonte. Exemplos que dá para cadastrar: ${alvo.ideia}.</span>`}
    </div>`).join('');

  return `<div class="tela">
    <div><p class="rotulo">Análise · ${ui.dia === ui.hoje ? 'hoje' : dataCurta(ui.dia)} · ${dia.tipo === 'treino' ? 'dia de treino' : 'dia comum'} · ${OBJETIVOS[faseDo(dia)].nome.toLowerCase()}</p>
      <h1>Como está o dia</h1></div>
    <div class="legenda">
      <span><i class="b-ok"></i>Na referência (90%+)</span><span><i class="b-perto"></i>Perto (50–89%)</span>
      <span><i class="b-baixo"></i>Abaixo</span><span><i class="b-acima"></i>Acima do limite</span></div>
    ${avisoAcucar(tot)}
    ${!temRegistro ? '<section class="faixa faixa-info"><span>Nada registrado neste dia, então tudo aparece abaixo. Isso não diz nada sobre a sua alimentação.</span></section>' : ''}
    ${!lista.length ? `<section class="faixa faixa-ok"><strong>Todos os micronutrientes, ômega-3 e aminoácidos estão na referência.</strong></section>` : `
    <section class="cartao">
      <div><h2>Ideias, se quiser completar</h2><span class="suave">Só com comida do seu cardápio. Suplementos não entram em sugestões: use se um profissional indicar. Ninguém precisa atingir tudo todo dia; o que conta é a média de vários dias.</span></div>
      ${planoHtml ? `<div class="plano">
        <span class="plano-titulo">Uma combinação possível</span>${planoHtml}
        <span>+${fmt(kcalPlano)} kcal · restam ${fmt(restam)} kcal na estimativa do dia</span>
        <strong>Com ela: ${c2.micros} de ${c2.microsTotal} micronutrientes e ${c2.aminos} de ${c2.aminosTotal} aminoácidos na referência.</strong>
        ${kcalPlano > restam ? '<span class="st-baixo">Passa da estimativa de calorias do dia; escolha só o que fizer sentido.</span>' : ''}
      </div>` : ''}
      ${sugHtml}
    </section>`}
    ${gruposAnalise(tot, metas)}
    <p class="rodape">Vitaminas e minerais: ingestão diária recomendada (IOM) para seu sexo e idade. Fibra: 14 g por 1.000 kcal. Sódio: limite da OMS. Ômega-3 EPA + DHA: 0,5 g (ISSFAL/AHA). Aminoácidos: referência da OMS por kg de peso. São referências de ingestão para adultos saudáveis: ficar abaixo num dia não indica deficiência. Não valem para gravidez, menores de 19 anos ou condições de saúde.</p>
  </div>`;
}

function telaHistorico() {
  const cat = catalogo();
  const resumo = (chave) => {
    const d = est.dias[chave];
    if (!d || (!Object.keys(d.itens ?? {}).length && !d.agua)) return null;
    return { ...resumoDia(d, cat, est.perfil), agua: (Number(d.agua) || 0) / metaAgua(est.perfil, d.tipo, d.treino) };
  };
  const semana = [];
  for (let i = 6; i >= 0; i--) {
    const k = somarDias(ui.hoje, -i);
    const r = resumo(k);
    semana.push({ k, r, letra: DIAS[dataDeChave(k).getDay()].charAt(0) });
  }
  const comDados = semana.filter((s) => s.r);
  const media = comDados.length ? Math.round((comDados.reduce((a, s) => a + s.r.prot, 0) / comDados.length) * 100) + '%' : '—';

  const barra = (v, rot) => `<div class="mini"><span>${rot} ${Math.round(v * 100)}%</span><div class="barra barra-fina"><span class="b-${status(v, 1)}" style="width:${pct(v, 1)}%"></span></div></div>`;
  const dias = [];
  for (let i = 0; i < ui.histN; i++) {
    const k = somarDias(ui.hoje, -i);
    const r = resumo(k);
    const tipo = est.dias[k]?.tipo;
    const ck = est.dias[k]?.checkin ?? {};
    const tr = est.dias[k]?.treino;
    const extras = [
      ck.sono ? `Sono ${fmt(ck.sono)} h` : '',
      ck.energia ? `Energia ${ck.energia}` : '', ck.foco ? `Foco ${ck.foco}` : '', ck.humor ? `Humor ${ck.humor}` : '',
      tipo === 'treino' && tr?.minutos ? `${TREINOS.find((x) => x.id === tr.modalidade)?.nome ?? 'Treino'} ${tr.minutos} min` : '',
    ].filter(Boolean).join(' · ');
    dias.push(`<button class="cartao dia" data-acao="abrir-dia" data-dia="${k}">
      <span class="dia-topo"><strong>${i === 0 ? 'Hoje' : i === 1 ? 'Ontem' : dataCurta(k)}</strong>
        ${r ? `<span class="tag ${tipo === 'treino' ? 'tag-treino' : ''}">${tipo === 'treino' ? 'Treino' : 'Comum'}</span>` : ''}
        ${icone(ICONES.dir, 18)}</span>
      ${r ? `<span class="dia-barras">${barra(r.kcal, 'Calorias')}${barra(r.prot, 'Proteína')}${barra(r.micros / r.microsTotal, 'Micros')}${barra(r.agua, 'Água')}</span>`
        : '<span class="suave">Sem registro. Toque para preencher.</span>'}
      ${extras ? `<span class="suave">${extras}</span>` : ''}
    </button>`);
  }

  return `<div class="tela">
    <div><p class="rotulo">Histórico</p><h1>Como foram os dias</h1>
      <p class="suave">Toque num dia para ver o que comeu e corrigir o que faltou registrar.</p></div>
    ${cartaoRelatorio()}
    ${cartaoPeso()}
    <section class="cartao">
      <div class="cartao-topo"><h2>Proteína, % da referência</h2><span class="suave">média ${media}</span></div>
      <div class="grafico">
        <div class="grafico-linha"><span>100%</span></div>
        ${semana.map((s) => `<div class="coluna" style="height:${s.r ? Math.round(Math.min(s.r.prot, 1.25) * 100) : 0}px"><span class="b-${s.r ? status(s.r.prot, 1) : 'vazio'}"></span></div>`).join('')}
      </div>
      <div class="grafico-dias">${semana.map((s) => `<span>${s.letra}</span>`).join('')}</div>
    </section>
    <div class="lista">${dias.join('')}</div>
    <button class="btn btn-contorno btn-largo" data-acao="mais-dias">Mostrar mais dias</button>
  </div>`;
}

function destaques(a) {
  const metas = calcularMetas(est.perfil, 'comum');
  const p = porcaoInfo(a);
  const d = [...VITAMINAS, ...MINERAIS, ...OUTROS, FIBRA].filter((n) => !n.limite && (a.n[n.k] || 0) * p.fator >= metas[n.k] * 0.15).map((n) => n.nome);
  return d.length ? d.join(', ') : 'energia';
}

function formulario() {
  const campo = (n) => `<label class="campo"><span>${n.nome} (${n.u})</span><input type="text" inputmode="decimal" name="n-${n.k}" placeholder="0"></label>`;
  const basicos = ['kcal', 'prot', 'carb', 'gord', 'fibra', 'na'];
  const extras = TODOS.filter((n) => !basicos.includes(n.k));
  return `<form class="cartao form" id="form-alimento">
    <h2>Novo alimento</h2>
    <label class="campo"><span>Nome</span><input type="text" name="nome" required placeholder="Ex.: Batata-doce assada"></label>
    <div class="grade-2">
      <label class="campo"><span>Medida caseira (opcional)</span><input type="text" name="medida" placeholder="Ex.: colher"></label>
      <label class="campo"><span>Gramas por medida</span><input type="text" inputmode="decimal" name="gramas" placeholder="Ex.: 25"></label>
    </div>
    <label class="campo"><span>Categoria</span><select name="categoria">${CATEGORIAS.map((c) => `<option value="${c.id}"${c.id === 'outros' ? ' selected' : ''}>${c.nome}</option>`).join('')}</select></label>
    <p class="suave">Valores por 100 g, como na tabela do rótulo (se o rótulo for por porção, faça a conta para 100 g).</p>
    <div class="grade-2">${basicos.map((k) => campo(TODOS.find((n) => n.k === k))).join('')}</div>
    <details><summary>Mais nutrientes (opcional)</summary><div class="grade-2">${extras.map(campo).join('')}</div></details>
    <div class="acoes"><button type="button" class="btn btn-contorno" data-acao="form-fechar">Cancelar</button>
      <button type="submit" class="btn btn-primario">Salvar alimento</button></div>
  </form>`;
}

// Seções da aba Alimentos. Receitas e Compras são módulos opcionais (Perfil → Módulos).
function seletorAlimentos() {
  const compras = cozinha.ligado('compras');
  const vistas = [['cardapio', 'Cardápio'], ...(cozinha.ligado('receitas') ? [['receitas', 'Receitas']] : []),
    ['plano', compras ? 'Plano' : 'Plano e compras'], ...(compras ? [['compras', 'Compras']] : [])];
  const atual = vistas.some(([v]) => v === ui.alimVista) ? ui.alimVista : 'cardapio';
  return `<div class="seg seg-${vistas.length}" role="group" aria-label="Seção de Alimentos">
    ${vistas.map(([v, n]) => `<button data-acao="alim-vista" data-v="${v}" aria-pressed="${atual === v}">${n}</button>`).join('')}</div>`;
}

function telaAlimentos() {
  const cartaoAlimento = (a) => {
    const p = porcaoInfo(a);
    const on = naLista(a);
    const meu = a.id.startsWith('meu-');
    return `<div class="cartao alimento">
      <div class="cartao-topo"><strong>${esc(a.nome)}</strong><span class="suave">${esc(p.rotulo)}</span></div>
      <div class="macros4">
        <span><b>${fmt(a.n.kcal * p.fator)}</b>kcal</span><span><b>${fmt(a.n.prot * p.fator)} g</b>proteína</span>
        <span><b>${fmt(a.n.carb * p.fator)} g</b>carbo</span><span><b>${fmt(a.n.gord * p.fator)} g</b>gordura</span></div>
      <span class="suave">Destaques: ${esc(destaques(a))}${meu ? ' · cadastrado por você' : ''}</span>
      <details><summary>Tabela completa (por 100 g)</summary>
        <table class="tabela">${TODOS.map((n) => `<tr><td>${n.nome}</td><td>${fmt(a.n[n.k] || 0)} ${n.u}</td></tr>`).join('')}</table></details>
      ${ui.confirmar === a.id ? `<div class="faixa faixa-perigo"><span>Apagar ${esc(a.nome)} do cardápio? Os dias em que você comeu continuam no histórico.</span>
        <div class="acoes"><button class="btn btn-contorno" data-acao="cancelar">Cancelar</button>
        <button class="btn btn-perigo" data-acao="apagar" data-id="${esc(a.id)}">Apagar</button></div></div>` : ''}
      <div class="acoes acoes-espaco">
        <button class="pill" data-acao="lista-toggle" data-id="${esc(a.id)}" aria-pressed="${on}">${on ? 'Na lista rápida' : 'Fora da lista'}</button>
        <button class="btn btn-texto-perigo" data-acao="pedir-apagar" data-id="${esc(a.id)}">Apagar</button></div>
    </div>`;
  };
  const grupos = agrupar(ativos()).map((g) => {
    const chave = `alim:${g.id}`;
    const naListaN = g.itens.filter(naLista).length;
    return `<section class="categoria">
      ${cabecalhoCategoria(chave, g.nome, `${g.itens.length} · ${naListaN} na lista rápida`)}
      ${fechada(chave) ? '' : `<div class="lista">${g.itens.map(cartaoAlimento).join('')}</div>`}</section>`;
  }).join('');
  const temPadraoRemovido = est.removidos.some((id) => padrao.some((a) => a.id === id));

  const seletor = seletorAlimentos();
  if (ui.alimVista === 'plano') return telaPlano(seletor);
  if (ui.alimVista === 'receitas' && cozinha.ligado('receitas')) return cozinha.telaReceitas();
  if (ui.alimVista === 'compras' && cozinha.ligado('compras')) return cozinha.telaCompras();

  return `<div class="tela">
    <div><p class="rotulo">Alimentos</p><h1>Meu cardápio</h1></div>
    ${seletor}
    <section class="faixa faixa-info">
      <strong>Para cadastrar um alimento novo</strong>
      <span>O jeito mais completo: peça à Claude, por exemplo “cadastra batata-doce assada”. O pedido vira uma atualização do app, que preenche macros, micronutrientes e os 9 aminoácidos essenciais, que não vêm no rótulo, e o alimento aparece aqui na próxima atualização do app.</span>
      ${ui.form ? '' : '<button class="btn btn-contorno" data-acao="form-abrir">+ Cadastrar manualmente</button>'}
    </section>
    ${ui.form ? formulario() : ''}
    <section class="categoria">
      ${cabecalhoCategoria('alim:refeicoes', 'Refeições', `${(est.refeicoes ?? []).length} salva${(est.refeicoes ?? []).length === 1 ? '' : 's'}`)}
      ${fechada('alim:refeicoes') ? '' : (est.refeicoes ?? []).length ? `<div class="cartao">
      ${est.refeicoes.map((r) => {
        const cat = catalogo();
        const itens = Object.entries(r.itens).map(([id, q]) => (cat[id] ? qtdTxt(cat[id], q) : null)).filter(Boolean).join(', ');
        return `<div class="refeicao"><div class="item-txt"><strong>${esc(r.nome)}</strong><span class="suave">${esc(itens)}</span></div>
          ${ui.confirmar === 'ref:' + r.id ? `<div class="acoes"><button class="btn btn-contorno" data-acao="cancelar">Cancelar</button>
            <button class="btn btn-perigo" data-acao="refeicao-apagar" data-id="${esc(r.id)}">Apagar</button></div>`
            : `<button class="btn btn-texto-perigo" data-acao="pedir-apagar" data-id="ref:${esc(r.id)}">Apagar</button>`}</div>`;
      }).join('')}</div>` : '<p class="suave">Nenhuma refeição salva. Na tela Hoje, marque o que comeu e toque em "Salvar o que marquei como refeição".</p>'}
    </section>
    ${grupos}
    ${temPadraoRemovido ? '<button class="btn btn-contorno btn-largo" data-acao="restaurar">Restaurar alimentos padrão apagados</button>' : ''}
  </div>`;
}

function telaPlano(seletor) {
  const P = plano();
  const refs = est.refeicoes ?? [];
  const cat = catalogo();
  const ordemCat = CATEGORIAS.map((c) => c.id);
  const sel = SEMANA.find((x) => x.d === ui.planoDia) ?? SEMANA[0];
  const chipsDias = SEMANA.map((x) => {
    const n = (P.dias[x.d] || []).length;
    return `<button class="dia-chip" data-acao="plano-dia" data-v="${x.d}" aria-pressed="${x.d === sel.d}" aria-label="${x.nome}${n ? `, ${n} refeição${n > 1 ? 'ões' : ''}` : ''}">${x.curto}${n ? `<small>${n}</small>` : ''}</button>`;
  }).join('');
  const custoTxt = (c) => (c.total > 0 ? `${reais(c.total)}${c.semPreco ? ' + itens sem preço' : ''}` : c.semPreco ? 'sem preço' : '');
  const semana = SEMANA.map((x) => {
    const nomes = (P.dias[x.d] || []).map((id) => refs.find((r) => r.id === id)?.nome).filter(Boolean);
    if (!nomes.length) return `<div class="plano-linha"><b>${x.curto}</b><span class="suave">nada planejado</span></div>`;
    const n = nutrientesDoDia(P, refs, x.d, cat);
    const c = custoTxt(custoDoDia(P, refs, x.d, cat));
    return `<div class="plano-linha"><b>${x.curto}</b><span class="item-txt"><span>${esc(nomes.join(' · '))}</span>
      <span class="suave">${fmt(n.kcal)} kcal · ${fmt(n.prot)} g proteína${c ? ` · ${c}` : ''}</span></span></div>`;
  }).join('');
  const lista = listaCompras(P, refs, cat, ordemCat);
  let total = 0, semPreco = 0;
  for (const it of lista) if (it.custo === null) semPreco++; else total += it.custo;
  const faltam = lista.filter((it) => !it.comprado).length;
  const linhasCompra = lista.map((it) => `<label class="compra${it.comprado ? ' compra-ok' : ''}">
      <input type="checkbox" data-comprado="${esc(it.id)}" ${it.comprado ? 'checked' : ''}>
      <span class="item-txt"><span>${esc(it.nome)}</span><span class="suave">${textoCompra(it, cat[it.id])}${it.custo !== null ? ` · ${reais(it.custo)}` : ''}</span></span></label>`).join('');
  const linhasPreco = lista.map((it) => `<label class="campo campo-preco"><span>${esc(it.nome)} · R$ por ${precoPorUnidade(cat[it.id]) ? esc(cat[it.id].medida.nome) : 'kg'}</span>
      <input type="text" inputmode="decimal" maxlength="8" data-preco="${esc(it.id)}" value="${P.precos[it.id] ? fmt(P.precos[it.id]) : ''}" placeholder="0,00"></label>`).join('');

  return `<div class="tela">
    <div><p class="rotulo">Alimentos</p><h1>Plano da semana</h1></div>
    ${seletor}
    ${refs.length ? `<section class="cartao">
      <h2>Refeições de cada dia</h2>
      <div class="dias-semana" role="group" aria-label="Dia da semana">${chipsDias}</div>
      <span class="suave">${sel.nome}: toque nas refeições para incluir ou tirar.</span>
      <div class="pills">${refs.map((r) => `<button class="pill" data-acao="plano-ref" data-id="${esc(r.id)}" aria-pressed="${(P.dias[sel.d] || []).includes(r.id)}">${esc(r.nome)}</button>`).join('')}</div>
      <button class="btn btn-contorno" data-acao="plano-copiar">Usar as refeições de ${sel.nome.toLowerCase()} em todos os dias</button>
    </section>
    <section class="cartao"><h2>Semana</h2><div class="plano-semana">${semana}</div></section>`
    : `<section class="faixa faixa-info"><strong>Primeiro, salve suas refeições</strong>
      <span>Na tela Hoje, marque o que come numa refeição (café da manhã, jantar...) e toque em “Salvar o que marquei como refeição”, ou salve ${cozinha.ligado('receitas') ? 'uma das receitas' : 'um dos cardápios prontos abaixo'}. Depois é só escolher aqui em quais dias você vai comer cada uma.</span></section>`}
    ${cozinha.ligado('receitas') ? `<button class="btn btn-contorno btn-largo" data-acao="abrir-receitas">Escolher refeições nas receitas</button>` : blocoCardapios()}
    ${lista.length ? `<section class="cartao">
      <div class="cartao-topo"><h2>Lista de compras</h2><span class="suave">${faltam ? `faltam ${faltam}` : 'tudo comprado'}</span></div>
      <span class="suave">Para a semana inteira do plano.${total > 0 ? ` Custo estimado: <b>${reais(total)}</b>${semPreco ? ` (${semPreco} ${semPreco > 1 ? 'itens' : 'item'} sem preço)` : ''}.` : ''}</span>
      <div class="lista-compras">${linhasCompra}</div>
      ${lista.some((it) => it.comprado) ? '<button class="btn btn-contorno" data-acao="plano-desmarcar">Desmarcar tudo (nova semana)</button>' : ''}
      ${cozinha.ligado('compras') && faltam ? `<button class="btn btn-primario" data-acao="plano-para-compras">Pôr na minha lista de compras</button>
        <span class="suave">Vai só o que não está marcado. Arroz, feijão e carnes já vão convertidos para o peso cru (aproximado).</span>` : ''}
    </section>
    <section class="categoria">
      ${cabecalhoCategoria('plano:precos', 'Preços', 'para estimar o custo')}
      ${fechada('plano:precos') ? '' : `<div class="cartao"><span class="suave">Coloque o preço que você paga no mercado. Ovo, latas e cápsulas: por unidade; o resto: por kg (ou litro).</span>${linhasPreco}</div>`}
    </section>` : ''}
  </div>`;
}

// Cardápios prontos: receitas com os alimentos do app que viram refeição com um toque.
function blocoCardapios() {
  const cat = catalogo();
  const refs = est.refeicoes ?? [];
  const chave = 'plano:prontos';
  const grupos = TIPOS.map((t) => {
    const cards = CARDAPIOS.filter((c) => c.tipo === t.id && Object.keys(c.itens).every((id) => cat[id])).map((c) => {
      const n = somarDia({ itens: c.itens }, cat);
      const salvo = jaSalvo(refs, c);
      const itens = Object.entries(c.itens).map(([id, q]) => qtdTxt(cat[id], q)).join(', ');
      return `<div class="cartao cardapio">
        <div class="cartao-topo"><strong>${esc(c.nome)}</strong>${salvo ? '<span class="tag tag-salvo">nas refeições</span>' : ''}</div>
        <span class="suave">${fmt(n.kcal)} kcal · ${fmt(n.prot)} g proteína · ${fmt(n.carb)} g carbo · ${fmt(n.gord)} g gordura</span>
        <span>${esc(itens)}</span>
        <details><summary>Como fazer</summary><p>${esc(c.preparo)}</p></details>
        <div class="acoes acoes-espaco">
          ${salvo ? `<button class="btn btn-texto-perigo" data-acao="pronto-tirar" data-id="${esc(c.id)}">Tirar das refeições</button>`
            : `<button class="btn btn-contorno" data-acao="pronto-salvar" data-id="${esc(c.id)}">Salvar nas refeições</button>`}
          ${ui.prontoConfirmar === c.id ? '' : `<button class="btn btn-primario" data-acao="pronto-comi" data-id="${esc(c.id)}">Comi hoje</button>`}</div>
        ${ui.prontoConfirmar === c.id ? `<div class="confirmar"><strong>Somar esta porção ao dia de hoje?</strong><span>≈ ${fmt(n.kcal)} kcal</span><span class="estimado">${ESTIMATIVA}</span>
          <div class="acoes"><button class="btn btn-contorno" data-acao="pronto-nao">Cancelar</button><button class="btn btn-primario" data-acao="pronto-confirmar" data-id="${esc(c.id)}">Confirmar registro</button></div></div>` : ''}
        ${ui.prontoComi === c.id ? '<span class="st-ok" role="status">Registrado no Hoje (valores estimados).</span>' : ''}
      </div>`;
    }).join('');
    return cards ? `<h3 class="cardapio-tipo">${t.nome}</h3>${cards}` : '';
  }).join('');
  return `<section class="categoria">
    ${cabecalhoCategoria(chave, 'Cardápios prontos', `${CARDAPIOS.length} receitas`)}
    ${fechada(chave) ? '' : `<span class="suave">Receitas montadas com os alimentos do app. “Salvar nas refeições” coloca a receita no Hoje e aqui no plano; “Comi hoje” soma os itens no dia, depois de você confirmar. Valores estimados.</span>${grupos}`}
  </section>`;
}

function telaPerfil() {
  const P = est.perfil;
  const campo = (rot, k, u) => `<div class="perfil-linha"><span>${rot}</span><div class="stepper">
      <button class="passo" data-acao="perfil-menos" data-k="${k}" aria-label="Diminuir ${rot}">−</button>
      <label class="qtd qtd-perfil"><input type="text" inputmode="decimal" value="${fmt(P[k])}" data-perfil="${k}" aria-label="${rot} em ${u}"><span class="qtd-un">${u}</span></label>
      <button class="passo" data-acao="perfil-mais" data-k="${k}" aria-label="Aumentar ${rot}">+</button></div></div>`;
  const escolha = (rot, k, ops) => `<div class="perfil-bloco" role="group" aria-label="${rot}"><span>${rot}</span><div class="pills">
      ${ops.map(([v, n]) => `<button class="pill" data-acao="perfil-opcao" data-k="${k}" data-v="${v}" aria-pressed="${(P[k] ?? PERFIL_PADRAO[k]) === v}">${n}</button>`).join('')}</div></div>`;
  const mT = calcularMetas(P, 'treino'), mC = calcularMetas(P, 'comum');
  // (no dia de treino com detalhes, a meta real soma o gasto do exercício registrado)
  const meta = (nome, m) => `<div class="meta-box"><span class="acento"><strong>${nome}</strong></span><span class="meta-kcal">${fmt(m.kcal)} kcal</span>
      <span>Proteína ${fmt(m.prot)} g</span><span>Carboidratos ${fmt(m.carb)} g</span><span>Gorduras ${fmt(m.gord)} g</span></div>`;

  return `<div class="tela">
    <div><p class="rotulo">Perfil e metas</p><h1>Seus dados</h1>
      ${!est.perfilDefinido ? '<p class="suave">Os valores abaixo são de exemplo. Ajuste com os seus.</p>' : ''}</div>
    <section class="cartao">
      ${campo('Peso', 'peso', 'kg')}${campo('Altura', 'altura', 'cm')}${campo('Idade', 'idade', 'anos')}
      ${escolha('Sexo', 'sexo', [['M', 'Masculino'], ['F', 'Feminino']])}
      ${escolha('Rotina fora do treino', 'rotina', [['sentado', 'Mais sentado'], ['empe', 'Em pé / andando'], ['bracal', 'Braçal']])}
      ${escolha('Fase da dieta', 'objetivo', Object.entries(OBJETIVOS).map(([k, o]) => [k, o.nome]))}
      ${escolha('Evitar cafeína a partir das', 'cafeinaAte', [13, 14, 15, 16, 17].map((h) => [h, `${h}h`]))}
    </section>
    <section class="cartao">
      <div class="cartao-topo"><h2>Estimativas · ${OBJETIVOS[P.objetivo ?? 'manter'].nome}</h2><span class="suave">gasto basal ${fmt(mT.tmb)} kcal</span></div>
      <div class="grade-2">${meta('Dia de treino', mT)}${meta('Dia comum', mC)}</div>
      <p class="suave">Gasto basal pela fórmula de Mifflin-St Jeor. No dia de treino, se você informar modalidade, duração e intensidade, a meta soma o gasto estimado do exercício; sem detalhes, usa o acréscimo padrão mostrado aqui. São pontos de partida para adultos saudáveis, com erro de 10% ou mais para cada pessoa.${notaProtecao(mC)}</p>
      <table class="tabela tabela-fases">
        <tr><td></td><td>Calorias</td><td>Proteína (treino / comum)</td><td>Gordura</td></tr>
        ${Object.entries(OBJETIVOS).map(([k, o]) => `<tr${k === (P.objetivo ?? 'manter') ? ' class="fase-atual"' : ''}><td>${o.nome}</td><td>${o.kcal === 1 ? 'manutenção' : `${o.kcal > 1 ? '+' : '−'}${Math.round(Math.abs(o.kcal - 1) * 100)}%`}</td><td>${fmt(o.protTreino)} / ${fmt(o.protComum)} g/kg</td><td>${fmt(o.gord)} g/kg</td></tr>`).join('')}
      </table>
      <p class="suave">O carboidrato fica com o restante das calorias. Troque a fase na tela Hoje ou aqui; cada dia guarda a fase em que foi registrado.</p>
    </section>
    ${cartaoPreferidos()}
    ${cartaoExames()}
    <section class="cartao">
      <h2>Partes opcionais</h2>
      ${[['receitas', 'Receitas', 'Biblioteca de receitas na aba Alimentos'], ['compras', 'Lista de compras', 'Lista do mercado na aba Alimentos']].map(([k, n, d]) => `<div class="perfil-linha"><span class="item-txt"><span>${n}</span><span class="suave">${d}</span></span>
        <button class="interruptor" role="switch" aria-checked="${cozinha.ligado(k)}" data-acao="modulo" data-k="${k}" aria-label="${n}"><span></span></button></div>`).join('')}
      <div class="perfil-linha"><span class="item-txt"><span>Lembrete de pesagem</span><span class="suave">Faixa na tela Hoje depois de 7 dias</span></span>
        <button class="interruptor" role="switch" aria-checked="${est.lembretePeso !== false}" data-acao="lembrete-peso" aria-label="Lembrete de pesagem"><span></span></button></div>
      <p class="suave">Desligar só esconde: nada do que você cadastrou é apagado.</p>
    </section>
    <section class="cartao">
      <h2>Aparência</h2>
      <div class="pills" role="group" aria-label="Tema">
        ${[['claro', 'Claro'], ['escuro', 'Escuro'], ['sistema', 'Automático']].map(([v, n]) => `<button class="pill" data-acao="tema" data-v="${v}" aria-pressed="${est.tema === v}">${n}</button>`).join('')}
      </div>
    </section>
    <section class="cartao">
      <h2>Backup</h2>
      <p class="suave">Seus registros ficam só neste aparelho. Instalar o app em outro lugar não copia nada: para levar os dados, exporte aqui e importe lá. Backups do antigo Alimentação funcionam.</p>
      <div class="acoes"><button class="btn btn-contorno" data-acao="exportar">Exportar backup</button>
        <button class="btn btn-contorno" data-acao="importar">Importar backup</button></div>
    </section>
    <section class="ren-plate sobre">${simbolo('ren-plate__symbol')}<h2>Ambrosia</h2><span>A mesa posta. Parte do Renaissance.</span><span>Versão ${VERSAO_APP}</span></section>
    <p class="rodape">${integracaoLigada() ? '' : 'Sem servidor, sem IA e sem ligação com outros apps: nada sai deste aparelho. '}Valores dos alimentos aproximados da TACO (Unicamp) e da USDA. Este app não substitui orientação de nutricionista ou médico.</p>
  </div>`;
}

// Ao terminar um treino registrado na Academia, o dia vira "dia de treino" e a
// musculação entra com os minutos do treino (se o dia já tinha outra modalidade,
// só o tipo do dia muda, para não apagar o que o João marcou).
function marcarTreino(chave, minutos) {
  const d = garantirDia(chave);
  d.tipo = 'treino';
  if (!d.treino?.modalidade || d.treino.modalidade === 'musculacao') {
    d.treino = { modalidade: 'musculacao', intensidade: 'moderada', ...d.treino, minutos: Math.max(Number(d.treino?.minutos) || 0, minutos) };
  }
  persistir();
  return true;
}

// Aba Academia (treino, alarmes, cronômetro, temporizadores) vive em academia-tela.js.
const academia = criarAcademia({
  estado: () => est, persistir, render: () => render(), abaAtual: () => ui.aba, esc,
  hoje: () => chaveData(), marcarTreino,
});
// Módulos opcionais Receitas e Lista de compras vivem em cozinha-tela.js.
const cozinha = criarCozinha({
  estado: () => est, persistir, render: () => render(), esc, fmt, num, icone, ICONES, catalogo, ativos, dataCurta,
  hoje: () => chaveData(), registrarHoje, catalogoRegistro, seletor: seletorAlimentos,
  abrirVista: (v) => { ui.alimVista = v; scrollTo(0, 0); },
});
const TELAS = {
  hoje: telaHoje, analise: telaAnalise, historico: telaHistorico, alimentos: telaAlimentos,
  academia: () => academia.tela(), perfil: telaPerfil,
};
const ABAS = [['hoje', 'Hoje'], ['analise', 'Análise'], ['historico', 'Histórico'], ['alimentos', 'Alimentos'], ['academia', 'Academia'], ['perfil', 'Perfil']];

function render() {
  if (ui.erro) {
    $main.innerHTML = `<div class="tela"><section class="faixa faixa-perigo"><strong>Não consegui carregar os alimentos.</strong><span>${esc(ui.erro)}</span>
      <button class="btn btn-contorno" data-acao="recarregar">Tentar de novo</button></section></div>`;
  } else {
    $main.innerHTML = TELAS[ui.aba]();
  }
  $nav.innerHTML = `<div class="ren-nav__brand">${simbolo('ren-symbol')}<span>Ambrosia</span></div>
    <ul class="ren-nav__list">${ABAS.map(([k, n]) => `<li><button class="ren-nav__item" data-acao="aba" data-aba="${k}" ${ui.aba === k ? 'aria-current="page"' : ''}>${icone(ICONES[k], 24)}<span>${n}</span></button></li>`).join('')}</ul>`;
  if (ui.aviso) { alert(ui.aviso); ui.aviso = null; }
}

function aplicarTema() {
  const root = document.documentElement;
  const escuro = est.tema === 'escuro' || (est.tema === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches);
  if (est.tema === 'sistema') delete root.dataset.renTheme; else root.dataset.renTheme = escuro ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', escuro ? '#1F2124' : '#FFFDF8');
}

// ---------- ações ----------
function aplicarQtd(id, qtd, alimento) {
  const d = garantirDia(ui.dia);
  const q = Math.max(0, Math.round(qtd * 100) / 100);
  if (q > 0) {
    d.itens[id] = q;
    if (!d.base[id]) { const a = alimento ?? catalogo()[id]; if (a) d.base[id] = JSON.parse(JSON.stringify(a)); }
  } else {
    delete d.itens[id];
    delete d.base[id];
  }
}
// Se o alimento já entrou no dia, novas quantidades usam a mesma medida e
// tabela desse primeiro registro, inclusive na confirmação da receita.
function catalogoRegistro() {
  const cat = catalogo();
  const base = diaDe(ui.hoje).base ?? {};
  return Object.fromEntries(Object.entries(cat).map(([id, a]) => [id, base[id] ?? a]));
}
// Soma uma receita (registroDeReceita) ao dia de hoje, qualquer que seja o dia
// aberto, e guarda o registro para identificar como estimativa e poder desfazer.
function registrarHoje(reg) {
  const antes = ui.dia;
  ui.dia = ui.hoje; // aplicarQtd usa o dia aberto
  const d = garantirDia(ui.hoje);
  for (const [id, q] of Object.entries(reg.itens)) aplicarQtd(id, (Number(d.itens?.[id]) || 0) + q);
  (d.receitas ??= []).push(reg);
  ui.dia = antes;
  persistir();
}
function setQtd(id, qtd) {
  const dia = diaDe(ui.dia);
  aplicarQtd(id, qtd);
  if (dia.receitas?.length) {
    // Quando o total é reduzido, retire primeiro o que foi anotado à parte.
    // Se a redução atingir receitas, desconte dos registros mais recentes.
    const registradas = dia.receitas.reduce((soma, r) => soma + (Number(r.itens?.[id]) || 0), 0);
    let excesso = registradas - (Number(dia.itens[id]) || 0);
    for (const r of [...dia.receitas].reverse()) {
      const anterior = Number(r.itens?.[id]) || 0;
      if (excesso < 0.005 || !anterior) continue;
      const restante = Math.max(0, Math.round((anterior - excesso) * 100) / 100);
      if (restante) r.itens[id] = restante; else delete r.itens[id];
      excesso -= anterior - restante;
      r.kcal = Math.round(somarDia({ itens: r.itens, base: dia.base }, catalogo()).kcal);
      r.ajustado = true;
    }
    dia.receitas = dia.receitas.filter((r) => Object.keys(r.itens ?? {}).length);
  }
  persistir();
  render();
}
function passoDe(id) { const a = alimentoDoDia(diaDe(ui.dia), id); return a?.medida ? 1 : 10; }
function setPerfil(k, v) {
  if (k === 'objetivo') {
    // Pelo Perfil, a fase vale daqui para frente (hoje incluso).
    const antes = ui.dia;
    ui.dia = ui.hoje;
    mudarFase(v);
    ui.dia = antes;
    est.perfilDefinido = true;
    render();
    return;
  }
  est.perfil = { ...est.perfil, [k]: v };
  est.perfilDefinido = true;
  // Mudar o peso no perfil também registra a pesagem de hoje.
  if (k === 'peso' && v > 0) est.pesos = registrarPeso(est.pesos ?? [], ui.hoje, v);
  persistir();
  render();
}

const PASSO_PERFIL = { peso: 1, altura: 1, idade: 1 };
const ACOES = {
  aba: (el) => {
    // Tocar em "Hoje" no menu sempre volta para o dia atual.
    if (el.closest('#nav') && el.dataset.aba === 'hoje') ui.dia = ui.hoje;
    ui.aba = el.dataset.aba; ui.confirmar = null; scrollTo(0, 0);
  },
  tipo: (el) => { garantirDia(ui.dia).tipo = el.dataset.tipo; persistir(); },
  fase: (el) => { mudarFase(el.dataset.v); },
  categoria: (el) => {
    const k = el.dataset.cat;
    const lista = est.categoriasFechadas ?? [];
    est.categoriasFechadas = lista.includes(k) ? lista.filter((x) => x !== k) : [...lista, k];
    persistir();
  },
  mais: (el) => { const id = el.dataset.id; setQtd(id, (Number(diaDe(ui.dia).itens?.[id]) || 0) + passoDe(id)); },
  menos: (el) => { const id = el.dataset.id; setQtd(id, (Number(diaDe(ui.dia).itens?.[id]) || 0) - passoDe(id)); },
  'copiar-ontem': () => {
    if (ui.dia !== ui.hoje) return;
    const ontem = diaDe(somarDias(ui.hoje, -1));
    const hoje = diaDe(ui.hoje);
    const cat = catalogo();
    const itens = Object.entries(ontem.itens ?? {}).filter(([id, qtd]) =>
      Number.isFinite(Number(qtd)) && Number(qtd) > 0 && (ontem.base?.[id] ?? cat[id]));
    if (!itens.length) { ui.aviso = 'Ontem não tem alimentos registrados para copiar.'; return; }
    if (!confirm('Somar os alimentos de ontem aos que você já registrou hoje?')) return;
    for (const [id, qtd] of itens) {
      const origem = ontem.base?.[id] ?? cat[id];
      const atual = Number(hoje.itens?.[id]) || 0;
      const destino = hoje.base?.[id] ?? (atual > 0 ? cat[id] : origem) ?? origem;
      const porcao = gramasDe(origem, Number(qtd)) / gramasDe(destino, 1);
      aplicarQtd(id, atual + porcao, destino);
    }
    persistir();
  },
  'dia-anterior': () => { ui.dia = somarDias(ui.dia, -1); },
  'dia-proximo': () => { if (ui.dia < ui.hoje) ui.dia = somarDias(ui.dia, 1); },
  'voltar-hoje': () => { ui.dia = ui.hoje; },
  'abrir-dia': (el) => { ui.dia = el.dataset.dia; ui.aba = 'hoje'; scrollTo(0, 0); },
  'alternar-analise': () => { ui.analiseAberta = !ui.analiseAberta; },
  comer: (el) => { const id = el.dataset.id; setQtd(id, (Number(diaDe(ui.dia).itens?.[id]) || 0) + Number(el.dataset.qtd)); },
  'lista-toggle': (el) => { const a = catalogo()[el.dataset.id]; est.lista[a.id] = !naLista(a); persistir(); },
  'pedir-apagar': (el) => { ui.confirmar = el.dataset.id; },
  cancelar: () => { ui.confirmar = null; },
  apagar: (el) => {
    const id = el.dataset.id;
    if (id.startsWith('meu-')) est.meus = est.meus.filter((a) => a.id !== id);
    else if (!est.removidos.includes(id)) est.removidos.push(id);
    ui.confirmar = null; persistir();
  },
  restaurar: () => { est.removidos = est.removidos.filter((id) => !padrao.some((a) => a.id === id)); persistir(); },
  'form-abrir': () => { ui.form = true; },
  'form-fechar': () => { ui.form = false; },
  'perfil-mais': (el) => { const k = el.dataset.k; setPerfil(k, est.perfil[k] + PASSO_PERFIL[k]); },
  'perfil-menos': (el) => { const k = el.dataset.k; setPerfil(k, Math.max(1, est.perfil[k] - PASSO_PERFIL[k])); },
  'perfil-opcao': (el) => { const v = el.dataset.v; setPerfil(el.dataset.k, /^\d+$/.test(v) ? Number(v) : v); },
  tema: (el) => { est.tema = el.dataset.v; persistir(); aplicarTema(); },
  'mais-dias': () => { ui.histN += 14; },
  treino: (el) => {
    const d = garantirDia(ui.dia);
    d.treino = { modalidade: 'musculacao', intensidade: 'moderada', ...d.treino, [el.dataset.k]: el.dataset.v };
    persistir();
  },
  'treino-min': (el) => {
    const d = garantirDia(ui.dia);
    const min = Math.max(0, (Number(d.treino?.minutos) || 0) + Number(el.dataset.d));
    d.treino = { modalidade: 'musculacao', intensidade: 'moderada', ...d.treino, minutos: min };
    persistir();
  },
  checkin: (el) => {
    const d = garantirDia(ui.dia);
    const v = Number(el.dataset.v);
    d.checkin = { ...d.checkin };
    // Tocar de novo na mesma nota apaga a nota.
    if (d.checkin[el.dataset.k] === v) delete d.checkin[el.dataset.k]; else d.checkin[el.dataset.k] = v;
    persistir();
  },
  sono: (el) => {
    const d = garantirDia(ui.dia);
    const atual = Number(d.checkin?.sono);
    const novo = atual ? Math.min(14, Math.max(0, atual + Number(el.dataset.d))) : 7;
    d.checkin = { ...d.checkin, sono: novo };
    persistir();
  },
  'registrar-peso': () => {
    const kg = num(document.getElementById('peso-hoje')?.value);
    if (kg < 20 || kg > 400) { ui.aviso = 'Digite o peso em kg, por exemplo 80,5.'; return; }
    est.pesos = registrarPeso(est.pesos ?? [], ui.hoje, kg);
    est.perfil = { ...est.perfil, peso: kg };
    est.perfilDefinido = true;
    persistir();
  },
  'refeicao-salvar': () => { ui.salvandoRefeicao = true; },
  'refeicao-cancelar': () => { ui.salvandoRefeicao = false; },
  'usar-refeicao': (el) => {
    const r = (est.refeicoes ?? []).find((x) => x.id === el.dataset.id);
    if (!r) return;
    const d = diaDe(ui.dia);
    for (const [id, q] of Object.entries(r.itens)) aplicarQtd(id, (Number(d.itens?.[id]) || 0) + Number(q));
    // Refeição salva a partir de uma receita: também aparece como estimativa.
    if (/^(pronto-|ref-rec-)/.test(r.id)) {
      const kcal = Math.round(somarDia({ itens: r.itens }, catalogo()).kcal);
      (garantirDia(ui.dia).receitas ??= []).push({ id: `rr${Date.now().toString(36)}`, receita: r.id, nome: r.nome, porcoes: 1, itens: { ...r.itens }, kcal });
    }
    persistir();
  },
  'receita-desfazer': (el) => {
    const d = garantirDia(ui.dia);
    const r = (d.receitas ?? []).find((x) => x.id === el.dataset.id);
    if (!r) return;
    for (const [id, q] of Object.entries(r.itens)) aplicarQtd(id, (Number(d.itens[id]) || 0) - Number(q));
    d.receitas = d.receitas.filter((x) => x !== r);
    persistir();
  },
  'lembrete-peso': () => { est.lembretePeso = est.lembretePeso === false; persistir(); },
  'pref-abrir': () => { ui.prefAberto = !ui.prefAberto; },
  preferido: (el) => {
    const k = el.dataset.k;
    const l = prioridade();
    est.preferidos = l.includes(k) ? l.filter((x) => x !== k) : [...l, k].slice(0, MAX_PREFERIDOS);
    persistir();
  },
  'usar-plano': () => {
    const d = diaDe(ui.dia);
    const soma = {};
    for (const r of refeicoesPlanejadas(ui.dia)) for (const [id, q] of Object.entries(r.itens)) soma[id] = (soma[id] || 0) + Number(q);
    for (const [id, q] of Object.entries(soma)) aplicarQtd(id, (Number(d.itens?.[id]) || 0) + q);
    persistir();
  },
  'alim-vista': (el) => { ui.alimVista = el.dataset.v; ui.prontoComi = null; ui.prontoConfirmar = null; },
  'pronto-salvar': (el) => {
    const c = CARDAPIOS.find((x) => x.id === el.dataset.id);
    if (!c || jaSalvo(est.refeicoes, c)) return;
    (est.refeicoes ??= []).push(refeicaoDe(c));
    persistir();
  },
  'pronto-tirar': (el) => {
    est.refeicoes = (est.refeicoes ?? []).filter((r) => r.id !== `pronto-${el.dataset.id}`);
    est.plano = limparApagadas(plano(), est.refeicoes);
    persistir();
  },
  'pronto-comi': (el) => { ui.prontoConfirmar = el.dataset.id; ui.prontoComi = null; },
  'pronto-nao': () => { ui.prontoConfirmar = null; },
  'pronto-confirmar': (el) => {
    const c = CARDAPIOS.find((x) => x.id === el.dataset.id);
    if (!c) return;
    registrarHoje(registroDeReceita(receitaPronta(c, catalogo()), catalogoRegistro(), 1, Date.now()));
    ui.prontoConfirmar = null;
    ui.prontoComi = c.id; // mostra a confirmação no cartão
  },
  'plano-dia': (el) => { ui.planoDia = Number(el.dataset.v); },
  'plano-ref': (el) => { est.plano = alternarRefeicao(plano(), ui.planoDia, el.dataset.id); persistir(); },
  'plano-copiar': () => { est.plano = copiarParaTodos(plano(), ui.planoDia); persistir(); },
  'plano-para-compras': () => {
    const cat = catalogo();
    const itens = listaCompras(plano(), est.refeicoes ?? [], cat).filter((it) => !it.comprado).map((it) => itemDeAlimento(cat[it.id], it.qtd));
    // "minimo": tocar de novo não dobra a compra.
    cozinha.porNaLista(itens, { minimo: true });
    ui.alimVista = 'compras'; scrollTo(0, 0);
  },
  modulo: (el) => { const k = el.dataset.k; est.modulos = { ...est.modulos, [k]: !cozinha.ligado(k) }; persistir(); },
  'plano-desmarcar': () => { plano().comprados = {}; persistir(); },
  'refeicao-apagar': (el) => {
    est.refeicoes = (est.refeicoes ?? []).filter((r) => r.id !== el.dataset.id);
    est.plano = limparApagadas(plano(), est.refeicoes);
    ui.confirmar = null;
    persistir();
  },
  'exame-apagar': (el) => {
    est.exames = (est.exames ?? []).filter((e) => !(e.k === el.dataset.k && e.data === el.dataset.data));
    persistir();
  },
  agua: (el) => {
    const d = garantirDia(ui.dia);
    d.agua = Math.max(0, (Number(d.agua) || 0) + Number(el.dataset.ml));
    persistir();
  },
  cafeina: (el) => {
    const c = CAFEINA.find((x) => x.id === el.dataset.id);
    const d = garantirDia(ui.dia);
    const agora = new Date();
    // Em dia passado não dá para saber a hora: registra sem horário.
    const hora = ui.dia === ui.hoje ? `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}` : null;
    (d.cafeina ??= []).push({ id: c.id, mg: c.mg, hora });
    persistir();
  },
  'cafeina-remover': (el) => {
    const d = garantirDia(ui.dia);
    d.cafeina = (d.cafeina ?? []).filter((_, i) => i !== Number(el.dataset.i));
    persistir();
  },
  exportar: () => {
    const blob = new Blob([JSON.stringify(est, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ambrosia-backup-${ui.hoje}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  importar: () => document.getElementById('arquivo-backup')?.click(),
  atualizar: () => location.reload(),
  recarregar: () => { ui.erro = null; iniciar(); },
};
Object.assign(ACOES, academia.acoes, cozinha.acoes);

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-acao]');
  if (!el || el.disabled) return;
  const acao = ACOES[el.dataset.acao];
  if (!acao) return;
  e.preventDefault();
  acao(el);
  render();
});

document.addEventListener('input', (e) => {
  if (e.target.id !== 'busca-alimento') { cozinha.aoDigitar(e.target); return; }
  ui.buscaAlimento = e.target.value;
  document.getElementById('registro-alimentos').innerHTML = registroAlimentos(diaDe(ui.dia));
});

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (academia.aoMudar(el) || cozinha.aoMudar(el)) return;
  if (el.matches('[data-qtd]')) setQtd(el.dataset.qtd, num(el.value));
  else if (el.matches('[data-comprado]')) {
    const P = plano();
    if (el.checked) P.comprados[el.dataset.comprado] = true; else delete P.comprados[el.dataset.comprado];
    persistir(); render();
  } else if (el.matches('[data-preco]')) {
    const P = plano();
    const v = num(el.value);
    if (v > 0) P.precos[el.dataset.preco] = Math.round(v * 100) / 100; else delete P.precos[el.dataset.preco];
    persistir(); render();
  }
  else if (el.matches('[data-perfil]')) setPerfil(el.dataset.perfil, num(el.value) || PERFIL_PADRAO[el.dataset.perfil]);
  else if (el.matches('[data-treino-min]')) {
    const d = garantirDia(ui.dia);
    d.treino = { modalidade: 'musculacao', intensidade: 'moderada', ...d.treino, minutos: Math.round(num(el.value)) };
    persistir(); render();
  } else if (el.matches('[data-sono]')) {
    const d = garantirDia(ui.dia);
    const h = Math.min(14, num(el.value));
    d.checkin = { ...d.checkin };
    if (h > 0) d.checkin.sono = h; else delete d.checkin.sono;
    persistir(); render();
  }
  else if (el.id === 'arquivo-backup' && el.files?.[0]) {
    try {
      const novo = importar(await el.files[0].text());
      if (confirm('Substituir os dados deste aparelho pelos do backup?')) {
        if (!salvar(novo)) throw new Error('Não foi possível salvar o backup no aparelho. Os dados anteriores foram mantidos.');
        est = novo;
        aplicarTema();
        render();
      }
    } catch (err) { alert(err.message || 'Arquivo inválido.'); }
    el.value = '';
  }
});

// Enter no campo de quantidade confirma e fecha o teclado.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('[data-qtd], [data-perfil], [data-treino-min], [data-sono], [data-preco]')) e.target.blur();
  // No motor do Safari, o Enter num campo com sugestões não envia o formulário.
  if (e.key === 'Enter' && !e.isComposing && e.target.matches('#compra-nome, #despensa-nome')) { e.preventDefault(); e.target.form.requestSubmit(); }
  if (e.key === 'Enter' && e.target.id === 'peso-hoje') { e.preventDefault(); ACOES['registrar-peso'](); render(); }
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'form-alarme') { e.preventDefault(); academia.aoEnviar(e.target); return; }
  if (cozinha.aoEnviar(e.target)) { e.preventDefault(); return; }
  if (e.target.id === 'form-refeicao') {
    e.preventDefault();
    const f = new FormData(e.target);
    const nome = String(f.get('nome') || '').trim();
    const dia = diaDe(ui.dia);
    const itens = {};
    for (const id of f.getAll('item')) if (dia.itens?.[id]) itens[id] = dia.itens[id];
    if (!nome || !Object.keys(itens).length) return;
    (est.refeicoes ??= []).push({ id: `ref-${Date.now()}`, nome, itens });
    ui.salvandoRefeicao = false;
    persistir(); render();
    return;
  }
  if (e.target.id === 'form-exame') {
    e.preventDefault();
    const f = new FormData(e.target);
    const k = String(f.get('k'));
    const valor = num(f.get('valor'));
    const data = String(f.get('data') || ui.hoje);
    if (!EXAMES.some((x) => x.k === k) || !(valor > 0)) return;
    est.exames = [...(est.exames ?? []).filter((x) => !(x.k === k && x.data === data)), { k, valor, data }];
    persistir(); render();
    return;
  }
  if (e.target.id !== 'form-alimento') return;
  e.preventDefault();
  const f = new FormData(e.target);
  const nome = String(f.get('nome') || '').trim();
  if (!nome) return;
  const n = {};
  for (const x of TODOS) n[x.k] = num(f.get(`n-${x.k}`) ?? 0);
  const medidaNome = String(f.get('medida') || '').trim();
  const gramas = num(f.get('gramas'));
  const medida = medidaNome && gramas > 0 ? { nome: medidaNome, plural: medidaNome.endsWith('s') ? medidaNome : medidaNome + 's', gramas } : null;
  const categoria = CATEGORIAS.some((c) => c.id === f.get('categoria')) ? String(f.get('categoria')) : 'outros';
  est.meus.push({ id: `meu-${Date.now()}`, nome, categoria, medida, lista: true, n });
  ui.form = false;
  persistir();
  render();
  scrollTo(0, 0);
});

// Se o app ficou aberto e virou o dia, vai para o dia novo.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const agora = chaveData();
  if (agora !== ui.hoje) {
    if (ui.dia === ui.hoje) ui.dia = agora;
    ui.hoje = agora;
    render();
  }
});
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', aplicarTema);

async function iniciar() {
  aplicarTema();
  try {
    const r = await fetch('data/alimentos.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    padrao = (await r.json()).alimentos;
  } catch (err) {
    ui.erro = `Verifique a internet e tente de novo (${err.message}).`;
  }
  render();
  academia.iniciar();
}

if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  // Chegou uma versão nova com o app aberto: avisa e espera. Nunca recarrega
  // sozinho, para não perder um texto pela metade.
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    const nossas = (await caches.keys()).map((k) => Number(/^alimentacao-v(\d+)$/.exec(k)?.[1])).filter(Boolean);
    if (Math.max(0, ...nossas) <= VERSAO_APP) return;
    const $v = document.getElementById('aviso-versao');
    $v.innerHTML = '<span>Há uma versão nova. Atualize quando terminar o que está fazendo.</span><button class="btn btn-primario" data-acao="atualizar">Atualizar</button>';
    $v.hidden = false;
  });
}
iniciar();
