/*! Renaissance Design System: comportamento opcional para menus, diálogos e notificações.
 *  Script clássico, sem dependências. Usa delegação no document: funciona com HTML inserido depois por qualquer framework. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || window.Renaissance) return;

  /* ---------- Tema ---------- */
  // null devolve a decisão ao sistema. Guardar a preferência é responsabilidade do aplicativo.
  function setTheme(theme) {
    var root = document.documentElement;
    if (theme === 'light' || theme === 'dark') root.setAttribute('data-ren-theme', theme);
    else root.removeAttribute('data-ren-theme');
  }

  /* ---------- Menu (padrão WAI-ARIA menu button) ---------- */
  var aberto = null; // { botao, menu }
  var busca = '';
  var relogio;
  function itens(menu) {
    return Array.prototype.filter.call(menu.querySelectorAll('[role^="menuitem"]'), function (i) {
      return !i.disabled && i.getAttribute('aria-disabled') !== 'true';
    });
  }
  function fecharMenu(devolverFoco) {
    if (!aberto) return;
    var a = aberto;
    aberto = null;
    a.menu.hidden = true;
    a.botao.setAttribute('aria-expanded', 'false');
    if (devolverFoco) a.botao.focus();
  }
  function abrirMenu(botao, ultimo) {
    var menu = document.getElementById(botao.getAttribute('aria-controls'));
    if (!menu) return;
    fecharMenu(false);
    menu.removeAttribute('data-side');
    menu.removeAttribute('data-align');
    menu.hidden = false;
    var r = menu.getBoundingClientRect();
    var b = botao.getBoundingClientRect();
    if (r.right > document.documentElement.clientWidth - 8 && b.right - r.width >= 8) menu.setAttribute('data-align', 'end');
    if (r.bottom > window.innerHeight - 8 && b.top - r.height >= 8) menu.setAttribute('data-side', 'top');
    botao.setAttribute('aria-expanded', 'true');
    aberto = { botao: botao, menu: menu };
    var lista = itens(menu);
    lista.forEach(function (i) { i.tabIndex = -1; });
    var alvo = lista[ultimo ? lista.length - 1 : 0];
    if (alvo) alvo.focus();
  }

  document.addEventListener('click', function (e) {
    var alvo = e.target instanceof Element ? e.target : null;
    if (!alvo) return;

    var botaoMenu = alvo.closest('[data-ren-menu]');
    if (botaoMenu) {
      if (aberto && aberto.botao === botaoMenu) fecharMenu(true);
      else abrirMenu(botaoMenu, false);
      return;
    }
    if (aberto) {
      if (alvo.closest('[role^="menuitem"]') && aberto.menu.contains(alvo)) fecharMenu(true);
      else if (!aberto.menu.contains(alvo)) fecharMenu(false);
    }

    var abrir = alvo.closest('[data-ren-dialog-open]');
    if (abrir) {
      var d = document.getElementById(abrir.getAttribute('data-ren-dialog-open'));
      if (d && !d.open) d.showModal();
      return;
    }
    var fechar = alvo.closest('[data-ren-dialog-close]');
    if (fechar) {
      var pai = fechar.closest('dialog');
      if (pai) pai.close(fechar.value || '');
      return;
    }
    // Toque fora: só em diálogos que aceitam ser dispensados.
    if (alvo.matches('dialog.ren-dialog[data-ren-dismissable]')) {
      var q = alvo.getBoundingClientRect();
      if (e.clientX < q.left || e.clientX > q.right || e.clientY < q.top || e.clientY > q.bottom) alvo.close('');
    }
  });

  document.addEventListener('keydown', function (e) {
    var foco = document.activeElement;
    if (!aberto) {
      if (foco && foco.matches('[data-ren-menu]') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        abrirMenu(foco, e.key === 'ArrowUp');
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault(); // impede que um diálogo em volta feche junto
      fecharMenu(true);
      return;
    }
    if (e.key === 'Tab') { fecharMenu(true); return; }
    var lista = itens(aberto.menu);
    var i = lista.indexOf(foco);
    var n = lista.length;
    var destino = null;
    if (!n) return;
    if (e.key === 'ArrowDown') destino = lista[(i + 1) % n];
    else if (e.key === 'ArrowUp') destino = lista[(i - 1 + n) % n];
    else if (e.key === 'Home') destino = lista[0];
    else if (e.key === 'End') destino = lista[n - 1];
    else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      clearTimeout(relogio);
      relogio = setTimeout(function () { busca = ''; }, 500);
      busca += e.key.toLocaleLowerCase();
      destino = lista.slice(i + 1).concat(lista.slice(0, i + 1)).find(function (x) {
        return x.textContent.trim().toLocaleLowerCase().indexOf(busca) === 0;
      });
    }
    if (destino) { e.preventDefault(); destino.focus(); }
  });

  /* ---------- Notificações ---------- */
  var regiao;
  // As regiões vivas precisam existir antes da primeira mensagem para serem anunciadas.
  function prepararRegiao() {
    if (regiao && regiao.isConnected) return regiao;
    regiao = document.createElement('div');
    regiao.className = 'ren-toasts';
    regiao.innerHTML = '<div role="status" aria-live="polite"></div><div role="alert" aria-live="assertive"></div>';
    document.body.appendChild(regiao);
    return regiao;
  }
  /** toast({ title, message, tone: 'info'|'success'|'warning'|'danger', duration, action: { label, onClick } }) → função que fecha */
  function toast(o) {
    var tom = ['success', 'warning', 'danger'].indexOf(o.tone) >= 0 ? o.tone : 'info';
    var faixa = prepararRegiao().children[tom === 'danger' ? 1 : 0];
    var el = document.createElement('div');
    el.className = 'ren-notice' + (tom === 'info' ? '' : ' ren-notice--' + tom);
    function texto(valor, classe) {
      if (!valor) return;
      var p = document.createElement('p');
      if (classe) p.className = classe;
      p.textContent = valor;
      el.appendChild(p);
    }
    texto(o.title, 'ren-notice__title');
    texto(o.message);
    var acoes = document.createElement('div');
    acoes.className = 'ren-notice__actions';
    if (o.action) {
      var a = document.createElement('button');
      a.type = 'button';
      a.className = 'ren-button';
      a.textContent = o.action.label;
      a.addEventListener('click', function () { fechar(); o.action.onClick(); });
      acoes.appendChild(a);
    }
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'ren-button ren-button--icon';
    x.setAttribute('aria-label', o.closeLabel || 'Dispensar');
    x.innerHTML = '<svg class="ren-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18"/></svg>';
    x.addEventListener('click', fechar);
    acoes.appendChild(x);
    el.appendChild(acoes);

    // Erros e mensagens com ação não somem sozinhos (WCAG 2.2.1).
    var duracao = o.duration != null ? o.duration : tom === 'danger' || o.action ? 0 : 6000;
    var timer;
    function contar() { if (duracao) timer = setTimeout(fechar, duracao); }
    function pausar() { clearTimeout(timer); }
    function fechar() { pausar(); el.remove(); }
    el.addEventListener('mouseenter', pausar);
    el.addEventListener('mouseleave', contar);
    el.addEventListener('focusin', pausar);
    el.addEventListener('focusout', contar);
    faixa.appendChild(el);
    contar();
    return fechar;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', prepararRegiao);
  else prepararRegiao();

  window.Renaissance = { setTheme: setTheme, toast: toast };
})();
