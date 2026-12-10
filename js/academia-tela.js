// Aba Academia: telas de Alarmes, Cronômetro e Temporizadores, som, tela ligada e
// avisos. A lógica de tempo fica em academia.js (pura e testada).
// Layout inspirado no app Relógio do iPhone (lista, janela de novo timer com
// rodas, atalhos em círculos, detalhe com anel grande), com as cores do app.
import {
  SONS, DIAS_CURTOS, SONECA_MS, normalizarAcademia, msDe, hmsDe, formatarTimer, formatarCrono,
  textoDuracao, novoTimer, restante, progresso, pausarTimer, retomarTimer, somarTempo,
  verificarTimers, adicionarRecente, apagarRecentes, decorrido, rodando, iniciarCrono, pararCrono,
  zerarCrono, voltaAtual, marcarVolta, extremosVoltas, textoRepetir, verificarAlarmes,
  proximoDisparo, ordenarAlarmes, novoAlarme, lerDuracao, rotuloAtalho, adicionarAtalho,
} from './academia.js';
import { criarTreino } from './treino-tela.js';

const TITULOS = { treino: 'Treino', alarmes: 'Alarmes', cronometro: 'Cronômetro', temporizadores: 'Temporizadores' };
const LIMITES = { h: 23, m: 59, s: 59 };
const ALTURA_RODA = 40; // px de cada número na roda
const ANEL = { pequeno: { r: 20, w: 4, caixa: 48 }, grande: { r: 120, w: 10, caixa: 260 } };
const d2 = (n) => String(n).padStart(2, '0');
const circ = (r) => 2 * Math.PI * r;

const I = {
  mais: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  ajustes: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4"/>',
  voltar: '<path d="M15 6l-6 6 6 6"/>',
  sino: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  relogio: '<path d="M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 8v4l3 2"/>',
};
const ic = (nome, t = 22) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[nome]}</svg>`;
const PLAY = (t = 22) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>`;
const PAUSA = (t = 18) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>`;

export function criarAcademia({ estado, persistir, render, abaAtual, esc, hoje, marcarTreino }) {
  // Estado salvo (no aparelho) e estado só da tela.
  const A = () => {
    const e = estado();
    if (!e.academia || !e.academia.cronometro || !e.academia.atalhos || !e.academia.treino) e.academia = normalizarAcademia(e.academia);
    return e.academia;
  };
  const treino = criarTreino({
    academia: A, persistir, esc, hoje, marcarTreino,
    padraoMs: () => A().padrao.ms,
    iniciarDescanso: (ms) => iniciarDescanso(ms),
  });
  const ui = {
    editando: false, sel: new Set(), rascunho: null, alarme: null, ajustes: false,
    novo: false, // janela "Novo temporizador" aberta
    detalhe: null, // id do timer aberto em tela cheia
  };
  const fila = []; // avisos tocando agora: { tipo, id, rotulo, som, totalMs?, hora?, adiar? }

  // ---------- som ----------
  // No iPhone:
  // 1) O som gerado pela página (Web Audio) fica mudo com a chave do modo
  //    silencioso. Por isso pedimos a sessão de áudio "playback" (iOS 17+) e
  //    tocamos o aviso por um <audio> comum (arquivo WAV gerado aqui mesmo).
  // 2) Nada toca antes de um toque na tela "destravar" o áudio; destravamos a
  //    cada toque até dar certo, tocando um som mudo.
  // 3) Apps web não podem vibrar no iPhone (navigator.vibrate não existe lá).
  // Notas: [frequência Hz, início s, duração s, volume, forma de onda].
  const NOTAS = {
    sino: [[880, 0, 1.0, 0.65, 'sine'], [1320, 0, 0.8, 0.25, 'sine']],
    bipe: [0, 0.18, 0.36].map((t) => [1000, t, 0.12, 0.9, 'square']),
    radar: [0, 1, 2, 3].map((i) => [600 + i * 120, i * 0.15, 0.12, 0.8, 'triangle']),
    suave: [[523, 0, 0.5, 0.6, 'sine'], [659, 0.25, 0.5, 0.6, 'sine'], [784, 0.5, 0.7, 0.6, 'sine']],
  };
  const TAXA = 22050;
  const onda = (tipo, fase) => {
    const s = Math.sin(fase);
    if (tipo === 'square') return s >= 0 ? 0.6 : -0.6;
    if (tipo === 'triangle') return (2 / Math.PI) * Math.asin(s);
    return s;
  };
  function amostras(notas) {
    const dur = Math.max(...notas.map(([, t, d]) => t + d)) + 0.05;
    const n = Math.ceil(dur * TAXA);
    const x = new Float32Array(n);
    for (const [f, t0, d, vol, tipo] of notas) {
      const a = Math.floor(t0 * TAXA), b = Math.min(n, Math.floor((t0 + d) * TAXA));
      for (let i = a; i < b; i++) {
        const t = (i - a) / TAXA;
        const env = t < 0.02 ? t / 0.02 : Math.exp((-5 * (t - 0.02)) / d); // ataque curto e queda suave
        x[i] += vol * env * onda(tipo, 2 * Math.PI * f * t);
      }
    }
    return x;
  }
  function wav(x) {
    const buf = new ArrayBuffer(44 + x.length * 2);
    const v = new DataView(buf);
    const str = (o, txt) => { for (let i = 0; i < txt.length; i++) v.setUint8(o + i, txt.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, TAXA, true); v.setUint32(28, TAXA * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 0x7fff, true);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  const urls = {};
  const urlSom = (som) => (urls[som] ??= wav(amostras(NOTAS[som] || NOTAS.sino)));
  const urlMudo = () => (urls.mudo ??= wav(new Float32Array(Math.ceil(0.05 * TAXA))));

  let ctx = null;
  let elAudio = null;
  let destravado = false; // o <audio> já tocou depois de um toque na tela
  function sessaoPlayback() {
    // iOS 17+: faz o som tocar mesmo com a chave no modo silencioso.
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch { /* sem suporte */ }
  }
  function audio() {
    try {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C();
      }
      if (ctx.state !== 'running') ctx.resume();
      return ctx;
    } catch { return null; }
  }
  // Chamado em todo toque na tela até o áudio estar liberado.
  function destravar() {
    sessaoPlayback();
    const c = audio();
    if (c) {
      try { // som mudo pelo Web Audio (destrava o contexto no iPhone)
        const b = c.createBuffer(1, 1, 22050);
        const src = c.createBufferSource();
        src.buffer = b; src.connect(c.destination); src.start(0);
      } catch { /* ignora */ }
    }
    if (destravado) return;
    try {
      if (!elAudio) {
        elAudio = new Audio();
        elAudio.setAttribute('playsinline', '');
        elAudio.preload = 'auto';
      }
      elAudio.src = urlMudo();
      const r = elAudio.play();
      const ok = () => { if (!destravado) { destravado = true; if (abaAtual() === 'academia') render(); } };
      if (r && r.then) r.then(ok).catch(() => {}); else ok();
    } catch { /* tenta de novo no próximo toque */ }
  }
  function tocarWebAudio(som) {
    const c = audio();
    if (!c) return;
    const t0 = c.currentTime + 0.02;
    for (const [f, t, d, vol, tipo] of NOTAS[som] || NOTAS.sino) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = tipo;
      o.frequency.setValueAtTime(f, t0 + t);
      g.gain.setValueAtTime(0.0001, t0 + t);
      g.gain.exponentialRampToValueAtTime(vol, t0 + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + d);
      o.connect(g).connect(c.destination);
      o.start(t0 + t);
      o.stop(t0 + t + d + 0.05);
    }
  }
  function tocarUmaVez(som) {
    sessaoPlayback();
    if (elAudio && destravado) {
      elAudio.src = urlSom(som);
      elAudio.currentTime = 0;
      const r = elAudio.play();
      if (r && r.catch) r.catch(() => tocarWebAudio(som)); // se o <audio> falhar, tenta pelo Web Audio
    } else {
      tocarWebAudio(som);
    }
    if ('vibrate' in navigator) { try { navigator.vibrate([400, 200, 400]); } catch { /* sem suporte */ } }
  }
  let laco = null;
  let fimLaco = 0;
  function iniciarSom() {
    if (laco) return;
    fimLaco = Date.now() + 60 * 1000; // toca por até 1 minuto
    const passo = () => {
      if (!fila.length || Date.now() > fimLaco) { pararSom(); return; }
      tocarUmaVez(fila[0].som);
    };
    passo();
    laco = setInterval(passo, 1800);
  }
  function pararSom() {
    clearInterval(laco);
    laco = null;
    try { if (elAudio) elAudio.pause(); } catch { /* ignora */ }
  }

  // ---------- tela ligada (Wake Lock, quando o aparelho permite) ----------
  // Com a tela apagada, o iPhone congela o app e nenhum som toca: por isso a
  // tela fica ligada enquanto há timer rodando, e a tela avisa se não deu.
  let trava = null;
  let estadoTela = null; // 'ligada' | 'falhou' | 'sem-suporte' | null
  async function atualizarTela() {
    const a = A();
    const precisa = a.telaLigada && document.visibilityState === 'visible'
      && (a.timers.some((t) => t.estado === 'rodando') || rodando(a.cronometro) || treino.tempoSessao(0) !== '');
    const antes = estadoTela;
    if (!precisa) {
      estadoTela = null;
      if (trava) { try { await trava.release(); } catch { /* ignora */ } trava = null; }
    } else if (!('wakeLock' in navigator)) {
      estadoTela = 'sem-suporte';
    } else if (!trava) {
      try {
        trava = await navigator.wakeLock.request('screen');
        trava.addEventListener('release', () => { trava = null; });
        estadoTela = 'ligada';
      } catch { trava = null; estadoTela = 'falhou'; }
    }
    if (estadoTela !== antes && abaAtual() === 'academia') render();
  }
  // Faixa com o que falta para o aviso tocar (som travado ou tela que pode apagar).
  function avisoSom() {
    const a = A();
    const ativo = a.timers.some((t) => t.estado === 'rodando') || a.alarmes.some((x) => x.ativo);
    if (!ativo) return '';
    const itens = [];
    if (!destravado) itens.push('<strong>Toque em qualquer lugar da tela</strong> para liberar o som do aviso (o iPhone exige um toque cada vez que o app é aberto).');
    if (a.timers.some((t) => t.estado === 'rodando') && (estadoTela === 'falhou' || estadoTela === 'sem-suporte' || !a.telaLigada)) {
      itens.push('O app não conseguiu manter a tela ligada. Se a tela apagar, o aviso não toca: em Ajustes do iPhone → Tela e Brilho → Bloqueio Automático, use um tempo maior durante o treino.');
    }
    if (!itens.length) return '';
    return `<section class="faixa faixa-aviso" role="status">${itens.map((t) => `<span>${t}</span>`).join('')}</section>`;
  }

  // ---------- aviso em tela cheia (tempo esgotado / alarme) ----------
  let $alerta = null;
  const horaAgora = () => { const d = new Date(); return `${d2(d.getHours())}:${d2(d.getMinutes())}`; };
  function desenharAlerta() {
    if (!$alerta) {
      $alerta = document.createElement('div');
      $alerta.id = 'acad-alerta';
      document.body.appendChild($alerta);
    }
    const x = fila[0];
    if (!x) { $alerta.hidden = true; $alerta.innerHTML = ''; return; }
    const timer = x.tipo === 'timer';
    const principal = timer
      ? '<button class="pilula pilula-acento" data-acao="acad-repetir">Repetir</button>'
      : x.adiar ? '<button class="pilula pilula-acento" data-acao="acad-adiar">Adiar 9 min</button>' : '';
    $alerta.hidden = false;
    $alerta.innerHTML = `<div class="alerta-tela" role="alertdialog" aria-modal="true" aria-labelledby="alerta-titulo" aria-describedby="alerta-tipo">
      <p class="alerta-tipo" id="alerta-tipo">${ic(timer ? 'relogio' : 'sino', 20)} ${timer ? 'Temporizador' : 'Alarme'}${x.rotulo ? ` · ${esc(x.rotulo)}` : ''}</p>
      <div class="alerta-hora" id="alerta-titulo">${timer ? horaAgora() : esc(x.hora)}</div>
      <p class="alerta-sub">${timer ? 'Tempo esgotado' : '&nbsp;'}</p>
      <div class="alerta-pilha">${principal}<button class="pilula pilula-cinza" data-acao="acad-parar">Parar</button></div>
      ${fila.length > 1 ? `<p class="suave">mais ${fila.length - 1} aviso${fila.length > 2 ? 's' : ''}</p>` : ''}
    </div>`;
    $alerta.querySelector('[data-acao="acad-parar"]')?.focus();
  }

  // ---------- relógio interno ----------
  function tick() {
    const a = A();
    const agora = Date.now();
    let mudou = false;
    const rt = verificarTimers(a.timers, agora);
    if (rt.acabaram.length) {
      a.timers = rt.timers;
      mudou = true;
      for (const { timer: t, tocar } of rt.acabaram) {
        if (tocar) fila.push({ tipo: 'timer', id: t.id, rotulo: t.rotulo || '', som: t.som, totalMs: t.totalMs });
      }
    }
    const ra = verificarAlarmes(a.alarmes, new Date(agora));
    if (ra.tocar.length) {
      a.alarmes = ra.alarmes;
      mudou = true;
      for (const al of ra.tocar) {
        fila.push({ tipo: 'alarme', id: al.id, rotulo: al.rotulo || 'Alarme', hora: al.hora, som: al.som || a.somAlarme, adiar: al.adiar });
      }
    }
    if (mudou) {
      persistir();
      desenharAlerta();
      if (fila.length) iniciarSom();
      if (abaAtual() === 'academia') render();
      atualizarTela();
    }
    atualizarRelogios(agora);
  }
  function atualizarRelogios(agora) {
    if (abaAtual() !== 'academia') return;
    const a = A();
    for (const el of document.querySelectorAll('[data-tick]')) {
      const [tipo, id] = el.dataset.tick.split(':');
      if (tipo === 'crono') { el.textContent = formatarCrono(decorrido(a.cronometro, agora)); continue; }
      if (tipo === 'volta') { el.textContent = formatarCrono(voltaAtual(a.cronometro, agora)); continue; }
      if (tipo === 'sessao') { el.textContent = treino.tempoSessao(agora); continue; }
      const t = a.timers.find((x) => x.id === id);
      if (!t) continue;
      if (tipo === 't') el.textContent = formatarTimer(restante(t, agora));
      else if (tipo === 'anel') el.style.strokeDashoffset = (Number(el.dataset.circ) * (1 - progresso(t, agora))).toFixed(1);
    }
  }

  // ---------- pedaços de tela ----------
  function rascunho() {
    if (!ui.rascunho) {
      const p = A().padrao;
      ui.rascunho = { ...hmsDe(p.ms), rotulo: p.rotulo || '', som: p.som };
    }
    return ui.rascunho;
  }
  const opcoesSom = (atual) => SONS.map((s) => `<option value="${s.id}"${s.id === atual ? ' selected' : ''}>${s.nome}</option>`).join('');
  const nomeSom = (id) => SONS.find((s) => s.id === id)?.nome ?? 'Sino';

  function anel(t, agora, tam, conteudo = '') {
    const { r, w, caixa } = ANEL[tam];
    const c = circ(r);
    const meio = caixa / 2;
    return `<svg class="anel anel-${tam}" viewBox="0 0 ${caixa} ${caixa}" aria-hidden="true">
        <circle cx="${meio}" cy="${meio}" r="${r}" class="anel-trilho" stroke-width="${w}"/>
        <circle cx="${meio}" cy="${meio}" r="${r}" class="anel-barra" stroke-width="${w}" data-tick="anel:${t.id}" data-circ="${c.toFixed(2)}"
          style="stroke-dasharray:${c.toFixed(2)};stroke-dashoffset:${(c * (1 - progresso(t, agora))).toFixed(1)}"/></svg>${conteudo}`;
  }

  // Barra do topo: ações à esquerda e à direita (como no Relógio do iPhone).
  function barraTopo(esq, dir) {
    return `<div class="barra-topo"><div class="barra-lado">${esq}</div><div class="barra-lado barra-dir">${dir}</div></div>`;
  }
  const botaoAjustes = () => `<button class="icone-btn" data-acao="acad-ajustes" aria-expanded="${ui.ajustes}" aria-label="Ajustes da Academia">${ic('ajustes')}</button>`;

  function seletorDuracao(pref, v) {
    const col = (k, nome) => `<div class="dur-col">
      <button class="passo" data-acao="acad-dur" data-pref="${pref}" data-k="${k}" data-d="1" aria-label="Mais ${nome}">+</button>
      <label class="dur-valor"><input type="text" inputmode="numeric" maxlength="2" value="${d2(v[k])}" data-acad="${pref}-${k}" aria-label="${nome}"><span>${nome}</span></label>
      <button class="passo" data-acao="acad-dur" data-pref="${pref}" data-k="${k}" data-d="-1" aria-label="Menos ${nome}">−</button></div>`;
    return `<div class="dur">${col('h', 'horas')}${col('m', 'min')}${col('s', 's')}</div>`;
  }

  function ajustes() {
    const a = A();
    return `<section class="cartao">
      <div class="cartao-topo"><h2>Ajustes da Academia</h2></div>
      <span class="suave">O temporizador novo já abre com estes valores.</span>
      ${seletorDuracao('padrao', hmsDe(a.padrao.ms))}
      <label class="campo"><span>Rótulo padrão</span><input type="text" maxlength="30" data-acad="padrao-rotulo" value="${esc(a.padrao.rotulo)}"></label>
      <div class="grade-2">
        <label class="campo"><span>Som do temporizador</span><select data-acad="padrao-som">${opcoesSom(a.padrao.som)}</select></label>
        <label class="campo"><span>Som do alarme</span><select data-acad="som-alarme">${opcoesSom(a.somAlarme)}</select></label>
      </div>
      <div class="perfil-bloco"><span>Atalhos (círculos de início rápido)</span>
        <div class="pills">${a.atalhos.map((ms) => `<button class="pill pill-remover" data-acao="acad-atalho-tirar" data-ms="${ms}" aria-label="Tirar atalho de ${textoDuracao(ms)}">${textoDuracao(ms)} ×</button>`).join('')}</div>
        <div class="acoes"><label class="campo campo-inline"><input type="text" data-acad="atalho-novo" placeholder="ex.: 1:30" aria-label="Novo atalho (minutos:segundos)"></label>
          <button class="btn btn-contorno" data-acao="acad-atalho-add">Adicionar</button></div></div>
      <label class="check"><input type="checkbox" data-acad="tela-ligada" ${a.telaLigada ? 'checked' : ''}> Manter a tela ligada enquanto um temporizador ou o cronômetro estiver rodando</label>
      <p class="suave">Não ouviu o teste? Aumente o volume do iPhone. Em iPhones com iOS mais antigo que o 17, tire também a chave lateral do modo silencioso. Apps web não conseguem vibrar no iPhone; por isso o aviso pisca na tela.</p>
      <div class="acoes acoes-espaco"><button class="btn btn-contorno" data-acao="acad-testar-som">Testar som</button>
        <button class="btn btn-primario" data-acao="acad-ajustes">Fechar</button></div>
    </section>`;
  }

  // Linha de timer ativo: tempo grande + rótulo; à direita, cancelar e o anel com pausar.
  function linhaTimer(t, agora) {
    const rod = t.estado === 'rodando';
    const fim = t.estado === 'terminado';
    const sub = `${esc(t.rotulo || textoDuracao(t.totalMs))}${t.estado === 'pausado' ? ' · pausado' : ''}${fim ? ' · terminou' : ''}`;
    return `<div class="linha-timer${fim ? ' timer-fim' : ''}${t.estado === 'pausado' ? ' timer-pausado' : ''}">
      <button class="linha-timer-txt" data-acao="acad-detalhe" data-id="${t.id}" aria-label="Abrir temporizador ${esc(t.rotulo || textoDuracao(t.totalMs))}">
        <span class="timer-tempo" data-tick="t:${t.id}" role="timer">${formatarTimer(restante(t, agora))}</span>
        <span class="suave">${sub}</span></button>
      <button class="circulo circulo-cinza" data-acao="acad-cancelar" data-id="${t.id}" aria-label="Cancelar">${ic('x', 18)}</button>
      ${fim ? `<button class="circulo circulo-acento" data-acao="acad-repetir-timer" data-id="${t.id}" aria-label="Repetir">${PLAY(20)}</button>`
        : `<button class="anel-btn" data-acao="acad-pausa" data-id="${t.id}" aria-label="${rod ? 'Pausar' : 'Retomar'}">${anel(t, agora, 'pequeno', `<span class="anel-icone">${rod ? PAUSA() : PLAY(18)}</span>`)}</button>`}
    </div>`;
  }

  function linhaRecente(r, editando) {
    const corpo = `<span class="recente-tempo">${formatarTimer(r.ms)}</span><span class="suave">${esc(r.rotulo || textoDuracao(r.ms))}</span>`;
    if (editando) {
      const marcado = ui.sel.has(r.id);
      return `<button class="linha-recente${marcado ? ' selecionado' : ''}" role="checkbox" aria-checked="${marcado}" data-acao="acad-sel" data-id="${r.id}">
        <span class="marca" aria-hidden="true">${marcado ? '✓' : ''}</span><span class="item-txt">${corpo}</span></button>`;
    }
    return `<div class="linha-recente"><span class="item-txt">${corpo}</span>
      <button class="circulo circulo-play" data-acao="acad-recente" data-id="${r.id}" aria-label="Iniciar ${esc(r.rotulo || 'temporizador')} de ${textoDuracao(r.ms)}">${PLAY()}</button></div>`;
  }

  function secaoRecentes(compacto = false) {
    const a = A();
    if (!a.recentes.length) return '';
    const editando = ui.editando && !compacto;
    const n = ui.sel.size;
    const todos = n === a.recentes.length;
    return `<section class="grupo-lista">
      <h2 class="grupo-titulo">Recentes</h2>
      ${editando ? `<div class="acoes acoes-espaco">
        <button class="btn btn-link" data-acao="acad-sel-tudo">${todos ? 'Desmarcar tudo' : 'Selecionar tudo'}</button>
        <button class="btn btn-perigo" data-acao="acad-apagar-sel" ${n ? '' : 'disabled'}>Apagar${n ? ` (${n})` : ''}</button></div>` : ''}
      <div class="lista-plana">${a.recentes.map((r) => linhaRecente(r, editando)).join('')}</div>
    </section>`;
  }

  // Rodas de rolar (horas, minutos, segundos) da janela de novo temporizador.
  function rodas(v) {
    const roda = (k, total, un, nome) => `<div class="roda-col">
      <div class="roda" data-roda="${k}" tabindex="0" role="spinbutton" aria-label="${nome}" aria-valuemin="0" aria-valuemax="${total - 1}" aria-valuenow="${v[k]}">
        ${Array.from({ length: total }, (_, i) => `<div class="roda-item">${i}</div>`).join('')}</div>
      <span class="roda-un" aria-hidden="true">${un}</span></div>`;
    return `<div class="rodas"><div class="roda-faixa" aria-hidden="true"></div>
      ${roda('h', 24, 'h', 'Horas')}${roda('m', 60, 'min', 'Minutos')}${roda('s', 60, 's', 'Segundos')}</div>`;
  }
  // Depois de desenhar, posiciona cada roda no valor do rascunho.
  function posicionarRodas() {
    const r = ui.rascunho;
    if (!r) return;
    for (const el of document.querySelectorAll('[data-roda]')) el.scrollTop = (r[el.dataset.roda] || 0) * ALTURA_RODA;
  }

  function janelaNovo() {
    const a = A();
    const r = rascunho();
    const total = msDe(r.h, r.m, r.s);
    return `<div class="folha-fundo" data-acao="acad-novo-fechar"></div>
    <section class="folha" role="dialog" aria-modal="true" aria-labelledby="folha-titulo">
      <div class="folha-topo">
        <button class="circulo circulo-cinza" data-acao="acad-novo-fechar" aria-label="Fechar">${ic('x', 18)}</button>
        <h2 id="folha-titulo">Temporizador</h2>
        <button class="circulo circulo-acento" data-acao="acad-iniciar" id="acad-btn-iniciar" aria-label="Iniciar" ${total > 0 ? '' : 'disabled'}>${PLAY(20)}</button>
      </div>
      ${rodas(r)}
      <div class="grupo-campos">
        <label class="linha-campo"><span>Rótulo</span><input type="text" maxlength="30" data-acad="novo-rotulo" value="${esc(r.rotulo)}" placeholder="Temporizador"></label>
        <label class="linha-campo"><span>Ao terminar</span><select data-acad="novo-som">${opcoesSom(r.som)}</select></label>
      </div>
      ${a.atalhos.length ? `<section class="grupo-lista"><h2 class="grupo-titulo">Atalhos</h2>
        <div class="atalhos">${a.atalhos.map((ms) => { const x = rotuloAtalho(ms); return `<button class="atalho" data-acao="acad-atalho" data-ms="${ms}" aria-label="Iniciar ${textoDuracao(ms)}"><b>${x.valor}</b><span>${x.unidade}</span></button>`; }).join('')}</div></section>` : ''}
      ${secaoRecentes(true)}
    </section>`;
  }

  function telaDetalhe(t) {
    const agora = Date.now();
    const rod = t.estado === 'rodando';
    const fim = t.estado === 'terminado';
    const quandoTermina = rod ? new Date(t.fimEm) : null;
    return `${barraTopo(`<button class="btn btn-link btn-voltar" data-acao="acad-detalhe-fechar">${ic('voltar', 20)} Temporizadores</button>`, '')}
      <h1 class="titulo-centro">${esc(t.rotulo || textoDuracao(t.totalMs))}</h1>
      <div class="detalhe-anel">${anel(t, agora, 'grande', `<div class="detalhe-centro">
          <span class="detalhe-fim">${quandoTermina ? `${ic('sino', 16)} ${d2(quandoTermina.getHours())}:${d2(quandoTermina.getMinutes())}` : fim ? 'terminou' : 'pausado'}</span>
          <span class="detalhe-tempo" data-tick="t:${t.id}" role="timer">${formatarTimer(restante(t, agora))}</span></div>`)}</div>
      <div class="crono-botoes">
        <button class="redondo" data-acao="acad-cancelar" data-id="${t.id}">Cancelar</button>
        ${fim ? `<button class="redondo redondo-iniciar" data-acao="acad-repetir-timer" data-id="${t.id}">Repetir</button>`
          : `<button class="redondo ${rod ? 'redondo-pausa' : 'redondo-iniciar'}" data-acao="acad-pausa" data-id="${t.id}">${rod ? 'Pausar' : 'Retomar'}</button>`}
      </div>
      <div class="grupo-campos">
        <label class="linha-campo"><span>Rótulo</span><input type="text" maxlength="30" data-acad="timer-rotulo" data-id="${t.id}" value="${esc(t.rotulo)}" placeholder="Temporizador"></label>
        <label class="linha-campo"><span>Ao terminar</span><select data-acad="timer-som" data-id="${t.id}">${opcoesSom(t.som)}</select></label>
      </div>
      ${fim ? '' : `<button class="btn btn-contorno btn-largo" data-acao="acad-mais1" data-id="${t.id}">+1 min</button>`}`;
  }

  function telaTimers() {
    const a = A();
    const agora = Date.now();
    const det = ui.detalhe && a.timers.find((t) => t.id === ui.detalhe);
    if (det) return telaDetalhe(det);
    ui.detalhe = null;
    const vazio = !a.timers.length && !a.recentes.length;
    return `${barraTopo(
      a.recentes.length ? `<button class="btn btn-link" data-acao="acad-editar">${ui.editando ? 'Concluir' : 'Editar'}</button>` : '',
      `${botaoAjustes()}<button class="icone-btn" data-acao="acad-novo" aria-label="Novo temporizador">${ic('mais', 26)}</button>`)}
      <h1 class="titulo-grande">Temporizadores</h1>
      ${seletorSecao()}
      ${ui.ajustes ? ajustes() : ''}
      ${avisoSom()}
      ${a.timers.length ? `<div class="lista-plana">${a.timers.map((t) => linhaTimer(t, agora)).join('')}</div>` : ''}
      ${vazio ? `<div class="vazio-grande"><p>Nenhum temporizador ainda.</p>
        <button class="btn btn-primario" data-acao="acad-novo">${ic('mais', 18)} Novo temporizador</button></div>` : ''}
      ${secaoRecentes()}
      <p class="rodape">O tempo continua contando com o app fechado, mas o som só toca com o app aberto.</p>
      ${ui.novo ? janelaNovo() : ''}`;
  }

  function telaCrono() {
    const c = A().cronometro;
    const agora = Date.now();
    const rod = rodando(c);
    const dec = decorrido(c, agora);
    const { melhor, pior } = extremosVoltas(c.voltas);
    const linhas = [];
    if (rod || dec > 0) {
      linhas.push(`<div class="volta"><span>Volta ${c.voltas.length + 1}</span><span data-tick="volta">${formatarCrono(voltaAtual(c, agora))}</span></div>`);
    }
    for (let i = c.voltas.length - 1; i >= 0; i--) {
      const cls = i === melhor ? ' volta-melhor' : i === pior ? ' volta-pior' : '';
      const marca = i === melhor ? ' · mais rápida' : i === pior ? ' · mais lenta' : '';
      linhas.push(`<div class="volta${cls}"><span>Volta ${i + 1}${marca}</span><span>${formatarCrono(c.voltas[i])}</span></div>`);
    }
    const esq = rod ? '<button class="redondo" data-acao="acad-volta">Volta</button>'
      : dec > 0 ? '<button class="redondo" data-acao="acad-zerar">Zerar</button>'
        : '<button class="redondo" disabled>Volta</button>';
    const dir = rod ? '<button class="redondo redondo-parar" data-acao="acad-crono">Parar</button>'
      : `<button class="redondo redondo-iniciar" data-acao="acad-crono">${dec > 0 ? 'Retomar' : 'Iniciar'}</button>`;
    return `${barraTopo('', botaoAjustes())}
      <h1 class="titulo-grande">Cronômetro</h1>
      ${seletorSecao()}
      ${ui.ajustes ? ajustes() : ''}
      <div class="crono-display" data-tick="crono" role="timer">${formatarCrono(dec)}</div>
      <div class="crono-botoes">${esq}${dir}</div>
      ${linhas.length ? `<div class="lista-plana voltas">${linhas.join('')}</div>` : ''}`;
  }

  function quando(d, agora) {
    const min = Math.max(1, Math.round((d - agora) / 60000));
    if (min < 60) return `em ${min} min`;
    const h = Math.floor(min / 60), m = min % 60;
    if (h < 24) return `em ${h} h${m ? ` ${m} min` : ''}`;
    return `${DIAS_CURTOS[d.getDay()].toLowerCase()} às ${d2(d.getHours())}:${d2(d.getMinutes())}`;
  }

  function formAlarme() {
    const f = ui.alarme;
    const novo = !f.id;
    return `<form class="cartao form" id="form-alarme">
      <h2>${novo ? 'Novo alarme' : 'Editar alarme'}</h2>
      <label class="campo"><span>Hora</span><input type="time" name="hora" value="${esc(f.hora)}" required class="hora-grande"></label>
      <label class="campo"><span>Nome</span><input type="text" name="rotulo" maxlength="30" value="${esc(f.rotulo)}" placeholder="Alarme"></label>
      <div class="perfil-bloco" role="group" aria-label="Repetir"><span>Repetir · ${textoRepetir(f.dias)}</span>
        <div class="dias">${DIAS_CURTOS.map((d, i) => `<button type="button" class="pill" data-acao="acad-alarme-dia" data-v="${i}" aria-pressed="${f.dias.includes(i)}">${d}</button>`).join('')}</div></div>
      <label class="campo"><span>Som</span><select name="som">${opcoesSom(f.som)}</select></label>
      <label class="check"><input type="checkbox" name="adiar" ${f.adiar ? 'checked' : ''}> Permitir adiar (soneca de 9 min)</label>
      <div class="acoes acoes-espaco">
        ${novo ? '<span></span>' : '<button type="button" class="btn btn-texto-perigo" data-acao="acad-alarme-apagar">Apagar</button>'}
        <span class="acoes"><button type="button" class="btn btn-contorno" data-acao="acad-alarme-cancelar">Cancelar</button>
          <button type="submit" class="btn btn-primario">Salvar</button></span>
      </div>
    </form>`;
  }

  function telaAlarmes() {
    const a = A();
    const agora = new Date();
    const lista = ordenarAlarmes(a.alarmes).map((al) => {
      const p = proximoDisparo(al, agora);
      return `<div class="linha-alarme${al.ativo ? '' : ' alarme-off'}">
        <button class="alarme-txt" data-acao="acad-alarme-editar" data-id="${al.id}" aria-label="Editar alarme das ${al.hora}">
          <span class="alarme-hora">${al.hora}</span>
          <span class="suave">${esc(al.rotulo || 'Alarme')} · ${textoRepetir(al.dias)}${p ? ` · toca ${quando(p, agora)}` : ''}</span></button>
        <button class="interruptor" role="switch" aria-checked="${al.ativo}" data-acao="acad-alarme-ligar" data-id="${al.id}" aria-label="Alarme das ${al.hora}"><span></span></button>
      </div>`;
    }).join('');
    return `${barraTopo('', `${botaoAjustes()}<button class="icone-btn" data-acao="acad-alarme-novo" aria-label="Novo alarme">${ic('mais', 26)}</button>`)}
      <h1 class="titulo-grande">Alarmes</h1>
      ${seletorSecao()}
      ${ui.ajustes ? ajustes() : ''}
      ${avisoSom()}
      ${ui.alarme ? formAlarme() : ''}
      ${lista ? `<div class="lista-plana">${lista}</div>` : ui.alarme ? '' : '<p class="vazio">Nenhum alarme. Toque em + para criar.</p>'}
      <section class="faixa faixa-aviso"><strong>O alarme só toca com o app aberto</strong>
        <span>Apps instalados pela web no iPhone não conseguem tocar com o app fechado ou a tela bloqueada. Para acordar, use o Relógio do iPhone; aqui ele serve para avisos durante o treino, com o app aberto.</span></section>`;
  }

  function seletorSecao() {
    const a = A();
    const seg = (id, nome) => `<button data-acao="acad-aba" data-v="${id}" aria-pressed="${a.aba === id}">${nome}</button>`;
    return `<div class="seg seg-4" role="group" aria-label="Seção da Academia">
      ${seg('treino', 'Treino')}${seg('alarmes', 'Alarmes')}${seg('cronometro', 'Cronômetro')}${seg('temporizadores', 'Timer')}</div>`;
  }

  // Descanso entre séries: um temporizador marcado como do treino (só um por vez).
  function iniciarDescanso(ms) {
    const a = A();
    const agora = Date.now();
    destravar();
    for (const t of a.timers) if (t.origem === 'treino') tirarDaFila(t.id);
    a.timers = [{ ...novoTimer(ms, 'Descanso', a.padrao.som, agora), origem: 'treino' }, ...a.timers.filter((t) => t.origem !== 'treino')];
    persistir();
    atualizarTela();
  }
  function faixaDescanso() {
    const t = A().timers.find((x) => x.origem === 'treino' && x.estado !== 'terminado');
    if (!t) return '';
    const rod = t.estado === 'rodando';
    return `<div class="descanso-faixa" role="status">
      <span class="item-txt"><span class="suave">Descanso${rod ? '' : ' · pausado'}</span><span class="descanso-tempo" data-tick="t:${t.id}" role="timer">${formatarTimer(restante(t, Date.now()))}</span></span>
      <button class="btn btn-contorno" data-acao="acad-mais1" data-id="${t.id}">+1 min</button>
      <button class="btn btn-contorno" data-acao="acad-cancelar" data-id="${t.id}">Pular</button></div>`;
  }
  function telaTreino() {
    return treino.tela({
      topo: barraTopo('', botaoAjustes()),
      secao: seletorSecao(),
      ajustes: ui.ajustes ? ajustes() : '',
      descanso: `${avisoSom()}${faixaDescanso()}`,
      barraVoltar: (txt, acao) => barraTopo(`<button class="btn btn-link btn-voltar" data-acao="${acao}">${ic('voltar', 20)} ${txt}</button>`, ''),
    });
  }

  function tela() {
    const a = A();
    if (ui.novo) setTimeout(posicionarRodas, 0);
    const corpo = a.aba === 'treino' ? telaTreino() : a.aba === 'alarmes' ? telaAlarmes() : a.aba === 'cronometro' ? telaCrono() : telaTimers();
    return `<div class="tela tela-academia" aria-label="Academia · ${TITULOS[a.aba]}">${corpo}</div>`;
  }

  // ---------- ações ----------
  function iniciarTimer(ms, rotulo, som) {
    const a = A();
    const agora = Date.now();
    destravar(); // destrava o som no iPhone (precisa de um toque)
    a.timers = [novoTimer(ms, rotulo, som, agora), ...a.timers];
    a.recentes = adicionarRecente(a.recentes, ms, rotulo, som, agora);
    ui.novo = false; // a janela some depois de iniciar
    ui.rascunho = null; // e o próximo novo volta ao padrão
    persistir();
    atualizarTela();
  }
  function mudarTimer(id, fn) {
    const a = A();
    const agora = Date.now();
    a.timers = a.timers.map((t) => (t.id === id ? fn(t, agora) : t));
    persistir();
    atualizarTela();
  }
  function tirarDaFila(id) {
    const i = fila.findIndex((x) => x.id === id);
    if (i >= 0) fila.splice(i, 1);
    if (!fila.length) pararSom();
    desenharAlerta();
  }
  function ajustarDuracao(pref, k, delta) {
    const a = A();
    const v = pref === 'padrao' ? hmsDe(a.padrao.ms) : rascunho();
    const passo = k === 's' ? 5 : 1;
    const max = LIMITES[k] + 1;
    v[k] = (((v[k] + delta * passo) % max) + max) % max;
    if (pref === 'padrao') { a.padrao.ms = msDe(v.h, v.m, v.s); persistir(); ui.rascunho = null; }
  }

  const acoes = {
    'acad-aba': (el) => { A().aba = el.dataset.v; ui.editando = false; ui.sel.clear(); ui.detalhe = null; ui.novo = false; persistir(); },
    'acad-ajustes': () => { ui.ajustes = !ui.ajustes; },
    'acad-testar-som': () => { destravar(); setTimeout(() => tocarUmaVez(A().padrao.som), 120); },
    'acad-dur': (el) => ajustarDuracao(el.dataset.pref, el.dataset.k, Number(el.dataset.d)),
    'acad-novo': () => { ui.novo = true; ui.rascunho = null; ui.editando = false; ui.sel.clear(); destravar(); },
    'acad-novo-fechar': () => { ui.novo = false; },
    'acad-iniciar': () => {
      lerTodasRodas(); // garante o valor de uma roda que ainda estava parando
      const r = rascunho();
      const ms = msDe(r.h, r.m, r.s);
      if (ms > 0) iniciarTimer(ms, r.rotulo.trim(), r.som);
    },
    'acad-atalho': (el) => {
      const a = A();
      const r = rascunho();
      iniciarTimer(Number(el.dataset.ms), (r.rotulo || a.padrao.rotulo || '').trim(), r.som || a.padrao.som);
    },
    'acad-atalho-add': () => {
      const a = A();
      const campo = document.querySelector('[data-acad="atalho-novo"]');
      const ms = lerDuracao(campo?.value);
      if (!ms) { campo?.focus(); return; }
      a.atalhos = adicionarAtalho(a.atalhos, ms);
      persistir();
    },
    'acad-atalho-tirar': (el) => { const a = A(); a.atalhos = a.atalhos.filter((x) => x !== Number(el.dataset.ms)); persistir(); },
    'acad-recente': (el) => {
      const r = A().recentes.find((x) => x.id === el.dataset.id);
      if (r) iniciarTimer(r.ms, r.rotulo, r.som || A().padrao.som);
    },
    'acad-detalhe': (el) => { ui.detalhe = el.dataset.id; scrollTo(0, 0); },
    'acad-detalhe-fechar': () => { ui.detalhe = null; },
    'acad-pausa': (el) => mudarTimer(el.dataset.id, (t, agora) => (t.estado === 'rodando' ? pausarTimer(t, agora) : retomarTimer(t, agora))),
    'acad-mais1': (el) => mudarTimer(el.dataset.id, (t, agora) => somarTempo(t, 60 * 1000, agora)),
    'acad-cancelar': (el) => {
      const a = A();
      a.timers = a.timers.filter((t) => t.id !== el.dataset.id);
      if (ui.detalhe === el.dataset.id) ui.detalhe = null;
      tirarDaFila(el.dataset.id);
      persistir();
      atualizarTela();
    },
    'acad-repetir-timer': (el) => {
      const a = A();
      const t = a.timers.find((x) => x.id === el.dataset.id);
      if (!t) return;
      a.timers = a.timers.filter((x) => x.id !== t.id);
      tirarDaFila(t.id);
      iniciarTimer(t.totalMs, t.rotulo, t.som);
      ui.detalhe = null;
    },
    'acad-editar': () => { ui.editando = !ui.editando; ui.sel.clear(); },
    'acad-sel': (el) => { const id = el.dataset.id; if (ui.sel.has(id)) ui.sel.delete(id); else ui.sel.add(id); },
    'acad-sel-tudo': () => {
      const ids = A().recentes.map((r) => r.id);
      if (ui.sel.size === ids.length) ui.sel.clear(); else ui.sel = new Set(ids);
    },
    'acad-apagar-sel': () => {
      const a = A();
      a.recentes = apagarRecentes(a.recentes, [...ui.sel]);
      ui.sel.clear();
      if (!a.recentes.length) ui.editando = false;
      persistir();
    },
    'acad-crono': () => {
      const a = A();
      const agora = Date.now();
      a.cronometro = rodando(a.cronometro) ? pararCrono(a.cronometro, agora) : iniciarCrono(a.cronometro, agora);
      persistir();
      atualizarTela();
    },
    'acad-volta': () => { const a = A(); a.cronometro = marcarVolta(a.cronometro, Date.now()); persistir(); },
    'acad-zerar': () => { A().cronometro = zerarCrono(); persistir(); atualizarTela(); },
    'acad-alarme-novo': () => { ui.alarme = { hora: '07:00', rotulo: '', dias: [], som: A().somAlarme, adiar: true }; },
    'acad-alarme-editar': (el) => {
      const al = A().alarmes.find((x) => x.id === el.dataset.id);
      if (al) ui.alarme = { id: al.id, hora: al.hora, rotulo: al.rotulo, dias: [...al.dias], som: al.som, adiar: al.adiar };
    },
    'acad-alarme-dia': (el) => {
      const d = Number(el.dataset.v);
      const dias = ui.alarme.dias;
      ui.alarme.dias = dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d].sort((x, y) => x - y);
    },
    'acad-alarme-cancelar': () => { ui.alarme = null; },
    'acad-alarme-apagar': () => {
      const a = A();
      a.alarmes = a.alarmes.filter((x) => x.id !== ui.alarme?.id);
      ui.alarme = null;
      persistir();
    },
    'acad-alarme-ligar': (el) => {
      const a = A();
      destravar();
      a.alarmes = a.alarmes.map((x) => (x.id === el.dataset.id ? { ...x, ativo: !x.ativo, soneca: null } : x));
      persistir();
    },
    'acad-parar': () => {
      const x = fila.shift();
      if (x?.tipo === 'timer') { const a = A(); a.timers = a.timers.filter((t) => t.id !== x.id); if (ui.detalhe === x.id) ui.detalhe = null; persistir(); }
      if (!fila.length) pararSom();
      desenharAlerta();
    },
    'acad-repetir': () => {
      const x = fila.shift();
      if (x?.tipo === 'timer') {
        const a = A();
        a.timers = a.timers.filter((t) => t.id !== x.id);
        if (ui.detalhe === x.id) ui.detalhe = null;
        iniciarTimer(x.totalMs, x.rotulo, x.som);
      }
      if (!fila.length) pararSom();
      desenharAlerta();
    },
    'acad-adiar': () => {
      const x = fila.shift();
      if (x?.tipo === 'alarme') {
        const a = A();
        a.alarmes = a.alarmes.map((al) => (al.id === x.id ? { ...al, soneca: Date.now() + SONECA_MS } : al));
        persistir();
      }
      if (!fila.length) pararSom();
      desenharAlerta();
    },
  };

  Object.assign(acoes, treino.acoes);

  // Campos (evento "change"). Devolve true se o campo era da Academia.
  function aoMudar(el) {
    const tr = treino.aoMudar(el);
    if (tr) { if (tr !== 'sem-render') render(); return true; }
    if (el.form?.id === 'form-alarme' && ui.alarme) {
      if (el.name === 'adiar') ui.alarme.adiar = el.checked;
      else if (['hora', 'rotulo', 'som'].includes(el.name)) ui.alarme[el.name] = el.value;
      return true;
    }
    const k = el.dataset?.acad;
    if (!k) return false;
    const a = A();
    const m = k.match(/^padrao-([hms])$/);
    if (m) {
      const v = Math.min(LIMITES[m[1]], Math.max(0, parseInt(el.value, 10) || 0));
      const x = hmsDe(a.padrao.ms);
      x[m[1]] = v;
      a.padrao.ms = msDe(x.h, x.m, x.s);
      persistir();
      ui.rascunho = null; // o novo temporizador passa a usar o padrão novo
    } else if (k === 'padrao-rotulo') { a.padrao.rotulo = el.value.trim(); persistir(); ui.rascunho = null; }
    else if (k === 'padrao-som') { a.padrao.som = el.value; persistir(); ui.rascunho = null; }
    else if (k === 'som-alarme') { a.somAlarme = el.value; persistir(); }
    else if (k === 'tela-ligada') { a.telaLigada = el.checked; persistir(); atualizarTela(); }
    else if (k === 'novo-rotulo') { rascunho().rotulo = el.value; return true; } // sem redesenhar: mantém a janela e as rodas
    else if (k === 'novo-som') { rascunho().som = el.value; return true; }
    else if (k === 'timer-rotulo' || k === 'timer-som') {
      const campo = k === 'timer-rotulo' ? 'rotulo' : 'som';
      a.timers = a.timers.map((t) => (t.id === el.dataset.id ? { ...t, [campo]: campo === 'rotulo' ? el.value.trim() : el.value } : t));
      persistir();
    } else if (k === 'atalho-novo') return true; // lido ao tocar em "Adicionar"
    render();
    return true;
  }

  // Rodas: lê o valor quando a rolagem para (uma espera por roda, para girar
  // duas rodas seguidas sem perder o valor da primeira).
  const esperaRoda = {};
  function lerRoda(el) {
    const k = el.dataset.roda;
    const v = Math.min(LIMITES[k], Math.max(0, Math.round(el.scrollTop / ALTURA_RODA)));
    const r = rascunho();
    r[k] = v;
    el.setAttribute('aria-valuenow', String(v));
    const btn = document.getElementById('acad-btn-iniciar');
    if (btn) btn.disabled = msDe(r.h, r.m, r.s) <= 0;
  }
  function lerTodasRodas() {
    for (const el of document.querySelectorAll('[data-roda]')) { clearTimeout(esperaRoda[el.dataset.roda]); lerRoda(el); }
  }
  function aoRolar(e) {
    const el = e.target;
    if (!(el instanceof Element) || !el.matches('[data-roda]')) return;
    const k = el.dataset.roda;
    clearTimeout(esperaRoda[k]);
    esperaRoda[k] = setTimeout(() => lerRoda(el), 90);
  }
  function aoTeclar(e) {
    if (treino.aoTeclar(e)) { render(); return; }
    const el = e.target;
    if (!(el instanceof Element) || !el.matches('[data-roda]')) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      el.scrollBy({ top: e.key === 'ArrowDown' ? ALTURA_RODA : -ALTURA_RODA, behavior: 'smooth' });
    }
  }

  // Formulário do alarme. Devolve true se tratou o envio.
  function aoEnviar(form) {
    if (form.id !== 'form-alarme' || !ui.alarme) return false;
    const f = new FormData(form);
    const a = A();
    const dados = {
      hora: String(f.get('hora') || ui.alarme.hora),
      rotulo: String(f.get('rotulo') || '').trim(),
      som: String(f.get('som') || a.somAlarme),
      adiar: f.get('adiar') === 'on',
      dias: ui.alarme.dias,
    };
    if (ui.alarme.id) {
      a.alarmes = a.alarmes.map((x) => (x.id === ui.alarme.id
        ? { ...x, ...dados, dias: [...dados.dias].sort((p, q) => p - q), ativo: true, ultimoDisparo: null, soneca: null } : x));
    } else {
      a.alarmes = [...a.alarmes, novoAlarme(dados, Date.now())];
    }
    destravar();
    ui.alarme = null;
    persistir();
    render();
    return true;
  }

  let iniciado = false;
  function iniciar() {
    if (iniciado) return; // "Tentar de novo" chama iniciar() outra vez
    iniciado = true;
    A();
    // Destrava o som a cada toque até dar certo (e retoma o Web Audio se o iPhone o suspendeu).
    const aoTocar = () => { if (!destravado || !ctx || ctx.state !== 'running') destravar(); };
    document.addEventListener('pointerdown', aoTocar, { passive: true });
    document.addEventListener('touchend', aoTocar, { passive: true });
    document.addEventListener('scroll', aoRolar, true); // rolagem não borbulha: captura
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('input', treino.aoDigitar);
    document.addEventListener('visibilitychange', () => { tick(); atualizarTela(); });
    setInterval(tick, 100);
    tick();
    atualizarTela();
  }

  return { tela, acoes, aoMudar, aoEnviar, iniciar };
}
