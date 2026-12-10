// Seção "Treino" da Academia: registrar séries durante o treino, ver o
// histórico e a evolução de carga de cada exercício. Lógica em treino.js.
import {
  SUGESTOES_EXERCICIOS, normalizarTreino, garantirExercicio, sessaoAtiva, iniciarSessao,
  adicionarNaSessao, tirarDaSessao, registrarSerie, apagarSerie, terminarSessao, apagarSessao,
  porExercicio, resumoSessao, historico, ultimaSerie, evolucao, recorde, ehRecorde,
  lerNumero, formatarCarga, formatarVolume, serieValida,
} from './treino.js';
import { lerDuracao, textoDuracao, formatarTimer } from './academia.js';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const d2 = (n) => String(n).padStart(2, '0');
function dataTexto(chave) {
  const [a, m, d] = String(chave).split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return `${DIAS[dt.getDay()]}, ${d} ${MESES[m - 1]}`;
}
const minutos = (ms) => Math.max(1, Math.round(ms / 60000));
const kg = (x) => `${formatarCarga(x)} kg`;
const serieTxt = (x) => (x.carga > 0 ? `${kg(x.carga)} × ${x.reps}` : `${x.reps} rep. (peso do corpo)`);

// academia: { estado(), persistir(), esc, hoje(), padraoMs(), iniciarDescanso(ms), marcarTreino(data, min) }
export function criarTreino({ academia, persistir, esc, hoje, padraoMs, iniciarDescanso, marcarTreino }) {
  const T = () => {
    const a = academia();
    if (!a.treino || !Array.isArray(a.treino.sessoes)) a.treino = normalizarTreino(a.treino);
    return a.treino;
  };
  const salvar = (novo) => { academia().treino = novo; persistir(); };
  const ui = { ver: null, rasc: {}, aviso: '' }; // ver: { tipo: 'ex' | 'sessao', id }

  const descansoDe = (exId) => T().exercicios.find((e) => e.id === exId)?.descansoMs || padraoMs();

  // ---------- partes ----------
  function grafico(ev) {
    const ult = ev.slice(-12);
    if (ult.length < 2) return '';
    const W = 300, H = 110, pad = 14;
    const vs = ult.map((x) => x.rm1);
    const min = Math.min(...vs) - 1, max = Math.max(...vs) + 1;
    const x = (i) => pad + (i * (W - 2 * pad)) / (ult.length - 1);
    const y = (v) => H - pad - ((v - min) / (max - min)) * (H - 2 * pad);
    const pts = ult.map((v, i) => `${x(i).toFixed(1)},${y(v.rm1).toFixed(1)}`).join(' ');
    return `<svg class="grafico-peso" viewBox="0 0 ${W} ${H}" role="img" aria-label="1RM estimado nos últimos treinos, de ${formatarCarga(Math.round(vs[0]))} a ${formatarCarga(Math.round(vs.at(-1)))} kg">
      <polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${ult.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v.rm1).toFixed(1)}" r="3.5" fill="currentColor"/>`).join('')}
    </svg>
    <div class="grafico-peso-rotulos"><span>${dataTexto(ult[0].data)} · ${kg(Math.round(vs[0]))}</span><span>${dataTexto(ult.at(-1).data)} · ${kg(Math.round(vs.at(-1)))}</span></div>`;
  }

  function cartaoExercicio(t, g) {
    const r = ui.rasc[g.exId] || {};
    const ult = g.series.at(-1) || ultimaSerie(t, g.exId);
    const carga = r.carga ?? (ult ? formatarCarga(ult.carga) : '');
    const reps = r.reps ?? (ult ? String(ult.reps) : '');
    const antes = !g.series.length && ult ? `<span class="suave">Última vez: ${serieTxt(ult)}</span>` : '';
    const series = g.series.map((x, i) => `<div class="serie">
        <span class="serie-n">${i + 1}</span><span class="serie-txt">${serieTxt(x)}${ehRecorde(t, x) ? ' <span class="tag tag-recorde">recorde</span>' : ''}</span>
        <button class="circulo circulo-cinza" data-acao="treino-serie-apagar" data-id="${x.id}" aria-label="Apagar série ${i + 1} de ${esc(g.nome)}">×</button></div>`).join('');
    return `<section class="cartao treino-ex">
      <div class="cartao-topo"><h2>${esc(g.nome)}</h2>
        <button class="btn btn-link" data-acao="treino-ex-tirar" data-id="${g.exId}" aria-label="Tirar ${esc(g.nome)} do treino">Tirar</button></div>
      ${antes}
      ${series ? `<div class="series">${series}</div>` : ''}
      <div class="serie-nova">
        <label class="campo"><span>Carga (kg)</span><input type="text" inputmode="decimal" maxlength="6" data-treino="carga" data-ex="${g.exId}" value="${esc(carga)}" placeholder="0"></label>
        <label class="campo"><span>Repetições</span><input type="text" inputmode="numeric" maxlength="3" data-treino="reps" data-ex="${g.exId}" value="${esc(reps)}" placeholder="10"></label>
        <button class="btn btn-primario" data-acao="treino-serie" data-id="${g.exId}">+ Série</button>
      </div>
    </section>`;
  }

  function telaSessao(t, s, ctx) {
    const grupos = porExercicio(s, t.exercicios);
    const naSessao = new Set(grupos.map((g) => g.exId));
    // Atalhos: exercícios já usados que ainda não estão neste treino (os mais recentes primeiro).
    const usados = historico(t).flatMap((x) => [...new Set(x.series.map((y) => y.exId))]);
    const rapidos = [...new Set([...usados, ...t.exercicios.map((e) => e.id)])]
      .filter((id) => !naSessao.has(id) && t.exercicios.some((e) => e.id === id)).slice(0, 8);
    const nomes = [...new Set([...t.exercicios.map((e) => e.nome), ...SUGESTOES_EXERCICIOS])];
    return `${ctx.topo}
      <h1 class="titulo-grande">Treino</h1>
      ${ctx.secao}
      ${ctx.ajustes}
      <p class="treino-relogio">Em andamento · <span data-tick="sessao" role="timer">${formatarTimer(Date.now() - s.inicio)}</span></p>
      ${ctx.descanso}
      ${grupos.map((g) => cartaoExercicio(t, g)).join('')}
      <section class="cartao">
        <h2>Adicionar exercício</h2>
        ${rapidos.length ? `<div class="pills">${rapidos.map((id) => `<button class="pill" data-acao="treino-ex-add" data-id="${id}">${esc(t.exercicios.find((e) => e.id === id).nome)}</button>`).join('')}</div>` : ''}
        <div class="acoes"><label class="campo campo-cresce"><span class="sr-only">Nome do exercício</span>
          <input type="text" list="treino-nomes" maxlength="40" data-treino="novo" placeholder="ex.: Supino reto" autocomplete="off"></label>
          <button class="btn btn-contorno" data-acao="treino-ex-novo">Adicionar</button></div>
        <datalist id="treino-nomes">${nomes.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      </section>
      <label class="check"><input type="checkbox" data-treino="descanso-auto" ${t.descansoAuto ? 'checked' : ''}> Começar o descanso ao registrar uma série (${textoDuracao(padraoMs())}, ou o tempo do exercício)</label>
      <div class="acoes acoes-espaco">
        <button class="btn btn-texto-perigo" data-acao="treino-descartar">Descartar</button>
        <button class="btn btn-primario" data-acao="treino-terminar">Terminar treino</button>
      </div>`;
  }

  function telaInicio(t, ctx) {
    const hist = historico(t);
    const exs = [...t.exercicios].sort((a, b) => (ultimaSerie(t, b.id)?.em || 0) - (ultimaSerie(t, a.id)?.em || 0));
    const linhasEx = exs.map((e) => {
      const u = ultimaSerie(t, e.id);
      const rec = recorde(t, e.id);
      const sub = u ? `última ${serieTxt(u)}${rec && rec.carga > 0 ? ` · recorde ${kg(rec.carga)}` : ''}` : 'sem séries ainda';
      return `<button class="linha-treino" data-acao="treino-ver" data-tipo="ex" data-id="${e.id}">
        <span class="item-txt"><b>${esc(e.nome)}</b><span class="suave">${sub}</span></span><span aria-hidden="true">›</span></button>`;
    }).join('');
    const linhasHist = hist.slice(0, 20).map((s) => {
      const r = resumoSessao(s);
      return `<button class="linha-treino" data-acao="treino-ver" data-tipo="sessao" data-id="${s.id}">
        <span class="item-txt"><b>${dataTexto(s.data)}</b><span class="suave">${r.exercicios} exercício${r.exercicios > 1 ? 's' : ''} · ${r.series} séries · ${formatarVolume(r.volume)} kg · ${minutos(r.duracaoMs)} min</span></span><span aria-hidden="true">›</span></button>`;
    }).join('');
    return `${ctx.topo}
      <h1 class="titulo-grande">Treino</h1>
      ${ctx.secao}
      ${ctx.ajustes}
      ${ui.aviso ? `<section class="faixa faixa-ok" role="status">${esc(ui.aviso)}</section>` : ''}
      <button class="btn btn-primario btn-largo btn-alto" data-acao="treino-comecar">Começar treino</button>
      ${linhasEx ? `<section class="grupo-lista"><h2 class="grupo-titulo">Exercícios</h2><div class="lista-plana">${linhasEx}</div></section>` : ''}
      ${linhasHist ? `<section class="grupo-lista"><h2 class="grupo-titulo">Treinos anteriores</h2><div class="lista-plana">${linhasHist}</div></section>`
        : '<p class="vazio">Toque em “Começar treino”, adicione os exercícios e registre cada série (carga e repetições). O descanso começa sozinho.</p>'}`;
  }

  function telaEvolucao(t, ex, ctx) {
    const ev = evolucao(t, ex.id);
    const rec = recorde(t, ex.id);
    const stat = (rot, val) => `<div class="stat"><span class="stat-val">${val}</span><span class="suave">${rot}</span></div>`;
    return `${ctx.voltar}
      <h1 class="titulo-grande">${esc(ex.nome)}</h1>
      ${rec ? `<div class="stats">
        ${stat('maior carga', rec.carga > 0 ? kg(rec.carga) : '—')}
        ${stat('1RM estimado', rec.rm1 > 0 ? kg(Math.round(rec.rm1)) : '—')}
        ${stat('treinos', rec.treinos)}</div>` : '<p class="vazio">Ainda sem séries deste exercício.</p>'}
      ${ev.length >= 2 ? `<section class="cartao"><h2>Evolução (1RM estimado)</h2>${grafico(ev)}
        <span class="suave">1RM estimado pela fórmula de Epley: carga × (1 + repetições ÷ 30). É uma estimativa, mais confiável em séries de até 10 repetições.</span></section>` : ''}
      ${ev.length ? `<section class="grupo-lista"><h2 class="grupo-titulo">Treinos</h2><div class="lista-plana">${[...ev].reverse().map((x) => `<div class="linha-info">
        <span class="item-txt"><b>${dataTexto(x.data)}</b><span class="suave">melhor ${serieTxt(x)} · ${x.series} série${x.series > 1 ? 's' : ''} · ${formatarVolume(x.volume)} kg</span></span></div>`).join('')}</div></section>` : ''}
      <section class="cartao">
        <label class="campo"><span>Descanso deste exercício (vazio = padrão de ${textoDuracao(padraoMs())})</span>
          <input type="text" inputmode="numeric" data-treino="descanso-ex" data-ex="${ex.id}" value="${ex.descansoMs ? esc(formatarTimer(ex.descansoMs)) : ''}" placeholder="ex.: 2:00"></label>
        <button class="btn btn-texto-perigo" data-acao="treino-ex-apagar" data-id="${ex.id}">Apagar exercício</button>
        <span class="suave">Apagar tira o exercício da lista; os treinos passados continuam no histórico.</span>
      </section>`;
  }

  function telaDetalheSessao(t, s, ctx) {
    const r = resumoSessao(s);
    return `${ctx.voltar}
      <h1 class="titulo-grande">${dataTexto(s.data)}</h1>
      <p class="suave">${d2(new Date(s.inicio).getHours())}:${d2(new Date(s.inicio).getMinutes())} · ${minutos(r.duracaoMs)} min · ${r.series} séries · ${formatarVolume(r.volume)} kg levantados</p>
      ${porExercicio(s, t.exercicios).filter((g) => g.series.length).map((g) => `<section class="cartao">
        <h2>${esc(g.nome)}</h2>
        <div class="series">${g.series.map((x, i) => `<div class="serie"><span class="serie-n">${i + 1}</span><span class="serie-txt">${serieTxt(x)}</span></div>`).join('')}</div>
      </section>`).join('')}
      <button class="btn btn-texto-perigo" data-acao="treino-sessao-apagar" data-id="${s.id}">Apagar este treino</button>`;
  }

  // ctx: { topo, secao, ajustes, descanso, barraVoltar(html) }
  function tela(ctx) {
    const t = T();
    const voltar = ctx.barraVoltar('Treino', 'treino-voltar');
    if (ui.ver?.tipo === 'ex') {
      const ex = t.exercicios.find((e) => e.id === ui.ver.id);
      if (ex) return telaEvolucao(t, ex, { ...ctx, voltar });
    }
    if (ui.ver?.tipo === 'sessao') {
      const s = t.sessoes.find((x) => x.id === ui.ver.id && x.fim);
      if (s) return telaDetalheSessao(t, s, { ...ctx, voltar });
    }
    ui.ver = null;
    const s = sessaoAtiva(t);
    return s ? telaSessao(t, s, ctx) : telaInicio(t, ctx);
  }

  // Tempo do treino em andamento (para o relógio da tela).
  function tempoSessao(agora) {
    const s = sessaoAtiva(T());
    return s ? formatarTimer(agora - s.inicio) : '';
  }

  // ---------- ações ----------
  function lerCampo(sel) { return document.querySelector(sel)?.value ?? ''; }
  function adicionarPorNome(nome) {
    const t = T();
    const g = garantirExercicio(t.exercicios, nome, Date.now());
    if (!g.id) return false;
    salvar(adicionarNaSessao({ ...t, exercicios: g.exercicios }, g.id));
    return true;
  }

  const acoes = {
    'treino-comecar': () => { ui.aviso = ''; salvar(iniciarSessao(T(), hoje(), Date.now())); scrollTo(0, 0); },
    'treino-ex-add': (el) => salvar(adicionarNaSessao(T(), el.dataset.id)),
    'treino-ex-novo': () => {
      if (!adicionarPorNome(lerCampo('[data-treino="novo"]'))) document.querySelector('[data-treino="novo"]')?.focus();
    },
    'treino-ex-tirar': (el) => {
      const t = T();
      const s = sessaoAtiva(t);
      const n = s ? s.series.filter((x) => x.exId === el.dataset.id).length : 0;
      if (n && !confirm(`Tirar o exercício e apagar as ${n} séries dele neste treino?`)) return;
      delete ui.rasc[el.dataset.id];
      salvar(tirarDaSessao(t, el.dataset.id));
    },
    'treino-serie': (el) => {
      const exId = el.dataset.id;
      const t = T();
      const carga = lerNumero(lerCampo(`[data-treino="carga"][data-ex="${exId}"]`) || '0');
      const reps = lerNumero(lerCampo(`[data-treino="reps"][data-ex="${exId}"]`));
      if (!serieValida(carga, reps)) {
        document.querySelector(`[data-treino="${Number.isFinite(carga) && carga >= 0 ? 'reps' : 'carga'}"][data-ex="${exId}"]`)?.focus();
        return;
      }
      const nome = t.exercicios.find((e) => e.id === exId)?.nome || 'Exercício';
      salvar(registrarSerie(t, { exId, nome, carga, reps }, Date.now()));
      ui.rasc[exId] = { carga: formatarCarga(carga), reps: String(reps) };
      if (T().descansoAuto) iniciarDescanso(descansoDe(exId));
    },
    'treino-serie-apagar': (el) => salvar(apagarSerie(T(), el.dataset.id)),
    'treino-terminar': () => {
      const t = T();
      const s = sessaoAtiva(t);
      if (!s) return;
      if (!s.series.length) {
        if (!confirm('Nenhuma série registrada. Encerrar sem salvar?')) return;
        salvar(terminarSessao(t, Date.now()));
        return;
      }
      const agora = Date.now();
      const min = minutos(agora - s.inicio);
      salvar(terminarSessao(t, agora));
      ui.rasc = {};
      const marcou = marcarTreino(s.data, min);
      const r = resumoSessao({ ...s, fim: agora });
      ui.aviso = `Treino salvo: ${r.series} séries, ${formatarVolume(r.volume)} kg em ${min} min.${marcou ? ` O dia ficou marcado como dia de treino (musculação, ${min} min).` : ''}`;
      scrollTo(0, 0);
    },
    'treino-descartar': () => {
      const t = T();
      const s = sessaoAtiva(t);
      if (!s) return;
      if (s.series.length && !confirm(`Descartar este treino e as ${s.series.length} séries registradas?`)) return;
      ui.rasc = {};
      salvar(apagarSessao(t, s.id));
    },
    'treino-ver': (el) => { ui.ver = { tipo: el.dataset.tipo, id: el.dataset.id }; ui.aviso = ''; scrollTo(0, 0); },
    'treino-voltar': () => { ui.ver = null; },
    'treino-ex-apagar': (el) => {
      const t = T();
      const ex = t.exercicios.find((e) => e.id === el.dataset.id);
      if (!ex || !confirm(`Apagar “${ex.nome}” da lista de exercícios?`)) return;
      salvar({ ...t, exercicios: t.exercicios.filter((e) => e.id !== ex.id) });
      ui.ver = null;
    },
    'treino-sessao-apagar': (el) => {
      if (!confirm('Apagar este treino do histórico?')) return;
      salvar(apagarSessao(T(), el.dataset.id));
      ui.ver = null;
    },
  };

  // Campos (evento "change"). Devolve true se era um campo do treino.
  function aoMudar(el) {
    const k = el.dataset?.treino;
    if (!k) return false;
    const t = T();
    if (k === 'carga' || k === 'reps') { (ui.rasc[el.dataset.ex] ??= {})[k] = el.value; return 'sem-render'; }
    if (k === 'novo') return 'sem-render';
    if (k === 'descanso-auto') salvar({ ...t, descansoAuto: el.checked });
    else if (k === 'descanso-ex') {
      const ms = el.value.trim() ? lerDuracao(el.value) : 0;
      salvar({ ...t, exercicios: t.exercicios.map((e) => (e.id === el.dataset.ex ? { ...e, descansoMs: ms || null } : e)) });
    }
    return true;
  }

  // Guarda carga e repetições a cada tecla: se a tela redesenhar no meio (fim do
  // descanso, por exemplo), o que foi digitado não se perde.
  function aoDigitar(e) {
    const el = e.target;
    const k = el?.dataset?.treino;
    if (k === 'carga' || k === 'reps') (ui.rasc[el.dataset.ex] ??= {})[k] = el.value;
  }

  // Enter no campo de nome adiciona o exercício.
  function aoTeclar(e) {
    if (e.key !== 'Enter' || !e.target.matches?.('[data-treino="novo"]')) return false;
    e.preventDefault();
    return adicionarPorNome(e.target.value);
  }

  return { tela, acoes, aoMudar, aoDigitar, aoTeclar, tempoSessao };
}
