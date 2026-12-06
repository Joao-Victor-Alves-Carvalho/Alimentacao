// Aba Academia: telas de Alarmes, Cronômetro e Temporizadores, som, tela ligada e
// avisos. A lógica de tempo fica em academia.js (pura e testada).
import {
  SONS, DIAS_CURTOS, SONECA_MS, normalizarAcademia, msDe, hmsDe, formatarTimer, formatarCrono,
  textoDuracao, novoTimer, restante, progresso, pausarTimer, retomarTimer, somarTempo,
  verificarTimers, adicionarRecente, apagarRecentes, decorrido, rodando, iniciarCrono, pararCrono,
  zerarCrono, voltaAtual, marcarVolta, extremosVoltas, textoRepetir, verificarAlarmes,
  proximoDisparo, ordenarAlarmes, novoAlarme,
} from './academia.js';

const TITULOS = { alarmes: 'Alarmes', cronometro: 'Cronômetro', temporizadores: 'Temporizadores' };
const LIMITES = { h: 23, m: 59, s: 59 };
const R = 52;
const CIRC = 2 * Math.PI * R;
const d2 = (n) => String(n).padStart(2, '0');
const PLAY = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';

export function criarAcademia({ estado, persistir, render, abaAtual, esc }) {
  // Estado salvo (no aparelho) e estado só da tela.
  const A = () => {
    const e = estado();
    if (!e.academia || !e.academia.cronometro) e.academia = normalizarAcademia(e.academia);
    return e.academia;
  };
  const ui = { editando: false, sel: new Set(), rascunho: null, alarme: null, ajustes: false };
  const fila = []; // avisos tocando agora: { tipo, id, rotulo, som, totalMs?, hora?, adiar? }

  // ---------- som (sintetizado, sem arquivos) ----------
  let ctx = null;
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
  function tom(c, freq, inicio, dur, vol = 0.25, tipo = 'sine') {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, inicio);
    g.gain.setValueAtTime(0.0001, inicio);
    g.gain.exponentialRampToValueAtTime(vol, inicio + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
    o.connect(g).connect(c.destination);
    o.start(inicio);
    o.stop(inicio + dur + 0.05);
  }
  const PADROES = {
    sino: (c, t) => { tom(c, 880, t, 1.0, 0.3); tom(c, 1320, t, 0.8, 0.12); },
    bipe: (c, t) => { for (let i = 0; i < 3; i++) tom(c, 1000, t + i * 0.18, 0.12, 0.2, 'square'); },
    radar: (c, t) => { for (let i = 0; i < 4; i++) tom(c, 600 + i * 120, t + i * 0.15, 0.12, 0.25, 'triangle'); },
    suave: (c, t) => { tom(c, 523, t, 0.5, 0.2); tom(c, 659, t + 0.25, 0.5, 0.2); tom(c, 784, t + 0.5, 0.7, 0.2); },
  };
  function tocarUmaVez(som) {
    const c = audio();
    if (c) (PADROES[som] || PADROES.sino)(c, c.currentTime + 0.02);
    if (navigator.vibrate) navigator.vibrate(300);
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
    laco = setInterval(passo, 1500);
  }
  function pararSom() { clearInterval(laco); laco = null; }

  // ---------- tela ligada (Wake Lock, quando o aparelho permite) ----------
  let trava = null;
  async function atualizarTela() {
    const a = A();
    const precisa = a.telaLigada && document.visibilityState === 'visible'
      && (a.timers.some((t) => t.estado === 'rodando') || rodando(a.cronometro));
    try {
      if (precisa && !trava && 'wakeLock' in navigator) {
        trava = await navigator.wakeLock.request('screen');
        trava.addEventListener('release', () => { trava = null; });
      } else if (!precisa && trava) {
        await trava.release();
        trava = null;
      }
    } catch { trava = null; }
  }

  // ---------- aviso (tempo esgotado / alarme) ----------
  let $alerta = null;
  function desenharAlerta() {
    if (!$alerta) {
      $alerta = document.createElement('div');
      $alerta.id = 'acad-alerta';
      document.body.appendChild($alerta);
    }
    const x = fila[0];
    if (!x) { $alerta.hidden = true; $alerta.innerHTML = ''; return; }
    const timer = x.tipo === 'timer';
    const botoes = timer
      ? '<button class="btn btn-contorno" data-acao="acad-repetir">Repetir</button>'
      : x.adiar ? '<button class="btn btn-contorno" data-acao="acad-adiar">Adiar 9 min</button>' : '';
    $alerta.hidden = false;
    $alerta.innerHTML = `<div class="alerta-fundo" role="alertdialog" aria-modal="true" aria-labelledby="alerta-titulo">
      <div class="alerta-caixa">
        <p class="rotulo">${timer ? 'Temporizador' : 'Alarme'}</p>
        <h1 id="alerta-titulo">${timer ? 'Tempo esgotado' : esc(x.hora)}</h1>
        <p>${esc(x.rotulo)}</p>
        <div class="alerta-botoes">${botoes}<button class="btn btn-primario" data-acao="acad-parar">Parar</button></div>
        ${fila.length > 1 ? `<p class="suave">mais ${fila.length - 1} aviso${fila.length > 2 ? 's' : ''}</p>` : ''}
      </div></div>`;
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
        if (tocar) fila.push({ tipo: 'timer', id: t.id, rotulo: t.rotulo || 'Temporizador', som: t.som, totalMs: t.totalMs });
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
      if (tipo === 't' || tipo === 'anel') {
        const t = a.timers.find((x) => x.id === id);
        if (!t) continue;
        if (tipo === 't') el.textContent = formatarTimer(restante(t, agora));
        else el.style.strokeDashoffset = (CIRC * (1 - progresso(t, agora))).toFixed(1);
      } else if (tipo === 'crono') el.textContent = formatarCrono(decorrido(a.cronometro, agora));
      else if (tipo === 'volta') el.textContent = formatarCrono(voltaAtual(a.cronometro, agora));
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
  const selectSom = (atributos, atual) => `<select ${atributos}>${SONS.map((s) => `<option value="${s.id}"${s.id === atual ? ' selected' : ''}>${s.nome}</option>`).join('')}</select>`;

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
      <h2>Ajustes da Academia</h2>
      <span class="suave">Todo temporizador novo já vem preenchido com estes valores.</span>
      ${seletorDuracao('padrao', hmsDe(a.padrao.ms))}
      <label class="campo"><span>Rótulo padrão</span><input type="text" maxlength="30" data-acad="padrao-rotulo" value="${esc(a.padrao.rotulo)}"></label>
      <div class="grade-2">
        <label class="campo"><span>Som do temporizador</span>${selectSom('data-acad="padrao-som"', a.padrao.som)}</label>
        <label class="campo"><span>Som do alarme</span>${selectSom('data-acad="som-alarme"', a.somAlarme)}</label>
      </div>
      <label class="check"><input type="checkbox" data-acad="tela-ligada" ${a.telaLigada ? 'checked' : ''}> Manter a tela ligada enquanto um temporizador ou o cronômetro estiver rodando</label>
      <div class="acoes acoes-espaco"><button class="btn btn-contorno" data-acao="acad-testar-som">Testar som</button>
        <button class="btn btn-primario" data-acao="acad-ajustes">Fechar</button></div>
    </section>`;
  }

  function cartaoTimer(t, agora) {
    const fim = t.estado === 'terminado';
    const rodandoT = t.estado === 'rodando';
    return `<section class="cartao timer${fim ? ' timer-fim' : ''}">
      <div class="timer-linha">
        <svg class="anel" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${R}" class="anel-trilho"/>
          <circle cx="60" cy="60" r="${R}" class="anel-barra" data-tick="anel:${t.id}" style="stroke-dasharray:${CIRC.toFixed(1)};stroke-dashoffset:${(CIRC * (1 - progresso(t, agora))).toFixed(1)}"/></svg>
        <div class="timer-info"><span class="timer-tempo" data-tick="t:${t.id}" role="timer">${formatarTimer(restante(t, agora))}</span>
          <span class="suave">${esc(t.rotulo || 'Temporizador')} · ${textoDuracao(t.totalMs)}${t.estado === 'pausado' ? ' · pausado' : ''}${fim ? ' · terminou' : ''}</span></div>
      </div>
      <div class="acoes timer-acoes">
        <button class="btn btn-contorno" data-acao="acad-cancelar" data-id="${t.id}">${fim ? 'Fechar' : 'Cancelar'}</button>
        ${fim ? `<button class="btn btn-primario" data-acao="acad-repetir-timer" data-id="${t.id}">Repetir</button>`
          : `<button class="btn btn-contorno" data-acao="acad-mais1" data-id="${t.id}">+1 min</button>
             <button class="btn ${rodandoT ? 'btn-pausar' : 'btn-primario'}" data-acao="acad-pausa" data-id="${t.id}">${rodandoT ? 'Pausar' : 'Retomar'}</button>`}
      </div></section>`;
  }

  function linhaRecente(r, editando) {
    const corpo = `<span class="recente-tempo">${formatarTimer(r.ms)}</span><span class="suave">${esc(r.rotulo || 'Temporizador')} · ${textoDuracao(r.ms)}</span>`;
    if (editando) {
      const marcado = ui.sel.has(r.id);
      return `<button class="item recente${marcado ? ' item-ativo' : ''}" role="checkbox" aria-checked="${marcado}" data-acao="acad-sel" data-id="${r.id}">
        <span class="marca" aria-hidden="true">${marcado ? '✓' : ''}</span><span class="item-txt">${corpo}</span></button>`;
    }
    return `<div class="item recente"><span class="item-txt">${corpo}</span>
      <button class="btn-play" data-acao="acad-recente" data-id="${r.id}" aria-label="Iniciar ${esc(r.rotulo || 'temporizador')} de ${textoDuracao(r.ms)}">${PLAY}</button></div>`;
  }

  function recentes() {
    const a = A();
    if (!a.recentes.length) {
      return `<section class="categoria"><div class="recentes-cab"><span class="cat-nome">Recentes</span></div>
        <p class="suave">Os temporizadores que você iniciar aparecem aqui. Depois é só tocar para começar de novo.</p></section>`;
    }
    const n = ui.sel.size;
    const todos = n === a.recentes.length;
    return `<section class="categoria">
      <div class="recentes-cab"><span class="cat-nome">Recentes</span>
        <button class="btn btn-link" data-acao="acad-editar">${ui.editando ? 'Concluir' : 'Editar'}</button></div>
      ${ui.editando ? `<div class="acoes acoes-espaco">
        <button class="btn btn-link" data-acao="acad-sel-tudo">${todos ? 'Desmarcar tudo' : 'Selecionar tudo'}</button>
        <button class="btn btn-perigo" data-acao="acad-apagar-sel" ${n ? '' : 'disabled'}>Apagar${n ? ` (${n})` : ''}</button></div>` : ''}
      <div class="lista">${a.recentes.map((r) => linhaRecente(r, ui.editando)).join('')}</div>
    </section>`;
  }

  function telaTimers() {
    const a = A();
    const agora = Date.now();
    const r = rascunho();
    const total = msDe(r.h, r.m, r.s);
    return `${a.timers.length ? `<div class="lista">${a.timers.map((t) => cartaoTimer(t, agora)).join('')}</div>` : ''}
      <section class="cartao">
        <div class="cartao-topo"><h2>Novo temporizador</h2>
          <button class="btn btn-link" data-acao="acad-rascunho-padrao">Usar padrão</button></div>
        ${seletorDuracao('novo', r)}
        <div class="grade-2">
          <label class="campo"><span>Rótulo</span><input type="text" maxlength="30" data-acad="novo-rotulo" value="${esc(r.rotulo)}" placeholder="Temporizador"></label>
          <label class="campo"><span>Som</span>${selectSom('data-acad="novo-som"', r.som)}</label>
        </div>
        <button class="btn btn-primario btn-largo btn-iniciar" data-acao="acad-iniciar" ${total > 0 ? '' : 'disabled'}>Iniciar${total > 0 ? ` · ${formatarTimer(total)}` : ''}</button>
      </section>
      ${recentes()}
      <p class="rodape">O tempo continua contando com o app fechado, mas o som só toca com o app aberto.</p>`;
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
    return `<section class="cartao crono">
        <div class="crono-display" data-tick="crono" role="timer">${formatarCrono(dec)}</div>
        <div class="crono-botoes">${esq}${dir}</div></section>
      ${linhas.length ? `<section class="cartao voltas">${linhas.join('')}</section>` : ''}`;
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
      <label class="campo"><span>Som</span>${selectSom('name="som"', f.som)}</label>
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
      return `<div class="item alarme${al.ativo ? '' : ' alarme-off'}">
        <button class="alarme-txt" data-acao="acad-alarme-editar" data-id="${al.id}" aria-label="Editar alarme das ${al.hora}">
          <span class="alarme-hora">${al.hora}</span>
          <span class="suave">${esc(al.rotulo || 'Alarme')} · ${textoRepetir(al.dias)}${p ? ` · toca ${quando(p, agora)}` : ''}</span></button>
        <button class="interruptor" role="switch" aria-checked="${al.ativo}" data-acao="acad-alarme-ligar" data-id="${al.id}" aria-label="Alarme das ${al.hora}"><span></span></button>
      </div>`;
    }).join('');
    return `${ui.alarme ? formAlarme() : '<button class="btn btn-primario btn-largo" data-acao="acad-alarme-novo">+ Novo alarme</button>'}
      ${lista ? `<div class="lista">${lista}</div>` : ui.alarme ? '' : '<p class="vazio">Nenhum alarme.</p>'}
      <section class="faixa faixa-aviso"><strong>O alarme só toca com o app aberto</strong>
        <span>Apps instalados pela web no iPhone não conseguem tocar com o app fechado ou a tela bloqueada. Para acordar, use o Relógio do iPhone; aqui ele serve para avisos durante o treino, com o app aberto.</span></section>`;
  }

  function tela() {
    const a = A();
    const seg = (id, nome) => `<button data-acao="acad-aba" data-v="${id}" aria-pressed="${a.aba === id}">${nome}</button>`;
    return `<div class="tela">
      <div class="cab-academia"><div><p class="rotulo">Academia</p><h1>${TITULOS[a.aba]}</h1></div>
        <button class="btn btn-contorno" data-acao="acad-ajustes" aria-expanded="${ui.ajustes}">Ajustes</button></div>
      <div class="seg seg-3" role="group" aria-label="Seção da Academia">
        ${seg('alarmes', 'Alarmes')}${seg('cronometro', 'Cronômetro')}${seg('temporizadores', 'Temporizador')}</div>
      ${ui.ajustes ? ajustes() : ''}
      ${a.aba === 'alarmes' ? telaAlarmes() : a.aba === 'cronometro' ? telaCrono() : telaTimers()}
    </div>`;
  }

  // ---------- ações ----------
  function iniciarTimer(ms, rotulo, som) {
    const a = A();
    const agora = Date.now();
    audio(); // destrava o som no iPhone (precisa de um toque)
    a.timers = [novoTimer(ms, rotulo, som, agora), ...a.timers];
    a.recentes = adicionarRecente(a.recentes, ms, rotulo, som, agora);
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
    'acad-aba': (el) => { A().aba = el.dataset.v; ui.editando = false; ui.sel.clear(); persistir(); },
    'acad-ajustes': () => { ui.ajustes = !ui.ajustes; },
    'acad-testar-som': () => tocarUmaVez(A().padrao.som),
    'acad-dur': (el) => ajustarDuracao(el.dataset.pref, el.dataset.k, Number(el.dataset.d)),
    'acad-rascunho-padrao': () => { ui.rascunho = null; },
    'acad-iniciar': () => {
      const r = rascunho();
      const ms = msDe(r.h, r.m, r.s);
      if (ms <= 0) return;
      iniciarTimer(ms, r.rotulo.trim(), r.som);
      ui.rascunho = null; // o próximo temporizador novo volta ao padrão
    },
    'acad-recente': (el) => {
      const r = A().recentes.find((x) => x.id === el.dataset.id);
      if (r) iniciarTimer(r.ms, r.rotulo, r.som || A().padrao.som);
    },
    'acad-pausa': (el) => mudarTimer(el.dataset.id, (t, agora) => (t.estado === 'rodando' ? pausarTimer(t, agora) : retomarTimer(t, agora))),
    'acad-mais1': (el) => mudarTimer(el.dataset.id, (t, agora) => somarTempo(t, 60 * 1000, agora)),
    'acad-cancelar': (el) => {
      const a = A();
      a.timers = a.timers.filter((t) => t.id !== el.dataset.id);
      tirarDaFila(el.dataset.id);
      persistir();
      atualizarTela();
    },
    'acad-repetir-timer': (el) => {
      const a = A();
      const t = a.timers.find((x) => x.id === el.dataset.id);
      if (!t) return;
      a.timers = a.timers.filter((x) => x.id !== t.id);
      iniciarTimer(t.totalMs, t.rotulo, t.som);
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
      audio();
      a.alarmes = a.alarmes.map((x) => (x.id === el.dataset.id ? { ...x, ativo: !x.ativo, soneca: null } : x));
      persistir();
    },
    'acad-parar': () => {
      const x = fila.shift();
      if (x?.tipo === 'timer') { const a = A(); a.timers = a.timers.filter((t) => t.id !== x.id); persistir(); }
      if (!fila.length) pararSom();
      desenharAlerta();
    },
    'acad-repetir': () => {
      const x = fila.shift();
      if (x?.tipo === 'timer') {
        const a = A();
        a.timers = a.timers.filter((t) => t.id !== x.id);
        iniciarTimer(x.totalMs, x.rotulo === 'Temporizador' ? '' : x.rotulo, x.som);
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

  // Campos (evento "change"). Devolve true se o campo era da Academia.
  function aoMudar(el) {
    if (el.form?.id === 'form-alarme' && ui.alarme) {
      if (el.name === 'adiar') ui.alarme.adiar = el.checked;
      else if (['hora', 'rotulo', 'som'].includes(el.name)) ui.alarme[el.name] = el.value;
      return true;
    }
    const k = el.dataset?.acad;
    if (!k) return false;
    const a = A();
    const m = k.match(/^(padrao|novo)-([hms])$/);
    if (m) {
      const v = Math.min(LIMITES[m[2]], Math.max(0, parseInt(el.value, 10) || 0));
      if (m[1] === 'padrao') {
        const x = hmsDe(a.padrao.ms);
        x[m[2]] = v;
        a.padrao.ms = msDe(x.h, x.m, x.s);
        persistir();
        ui.rascunho = null; // o novo temporizador passa a usar o padrão novo
      } else rascunho()[m[2]] = v;
    } else if (k === 'padrao-rotulo') { a.padrao.rotulo = el.value.trim(); persistir(); ui.rascunho = null; }
    else if (k === 'padrao-som') { a.padrao.som = el.value; persistir(); ui.rascunho = null; }
    else if (k === 'som-alarme') { a.somAlarme = el.value; persistir(); }
    else if (k === 'tela-ligada') { a.telaLigada = el.checked; persistir(); atualizarTela(); }
    else if (k === 'novo-rotulo') rascunho().rotulo = el.value;
    else if (k === 'novo-som') rascunho().som = el.value;
    render();
    return true;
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
    audio();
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
    document.addEventListener('pointerdown', () => { if (!ctx) audio(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { tick(); atualizarTela(); });
    setInterval(tick, 100);
    tick();
    atualizarTela();
  }

  return { tela, acoes, aoMudar, aoEnviar, iniciar };
}
