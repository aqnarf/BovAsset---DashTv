/*
 * ROTAÇÃO DE TELAS + CONTROLE REMOTO
 * - Idle: troca de tela a cada config.screenMs.
 * - Atualização na planilha: as telas com itens alterados entram numa fila, na ordem
 *   em que as mudanças surgiram. A dash vai direto para a 1ª da fila, passa por cada
 *   uma (config.screenMs cada) e depois volta para a tela inicial (config.homeScreen).
 * - Setas esquerda/direita: pausam e trocam de tela.
 * - Enter (OK): pausa/retoma.
 * - Pausado, sem input por config.idleResumeMs: volta ao idle. A fila espera a pausa acabar.
 */
window.DASH = window.DASH || {};

DASH.rotation = (function () {
  const cfg = DASH.config;

  // keyCodes do navegador e do controle Samsung (Tizen)
  const KEY = {
    LEFT: 37,
    RIGHT: 39,
    UP: 38,
    DOWN: 40,
    ENTER: 13,
    BACK: 10009 // botão Voltar no Tizen
  };

  let screens = [];
  let dots = [];
  let tabs = [];
  let index = 0;
  let paused = false;
  let timer = null;
  let idleTimer = null;
  let queue = [];          // nomes de tela (data-screen) com atualização para mostrar
  let inUpdates = false;   // está passando pelas telas atualizadas

  function indexOf(name) {
    for (let i = 0; i < screens.length; i++) if (screens[i].getAttribute("data-screen") === name) return i;
    return -1;
  }

  function show(i) {
    const prev = screens[index];
    index = (i + screens.length) % screens.length;
    screens.forEach(function (s, n) { s.classList.toggle("is-active", n === index); });
    dots.forEach(function (d, n) { d.classList.toggle("is-active", n === index); });
    tabs.forEach(function (t, n) { t.classList.toggle("is-active", n === index); });
    if (DASH.render && DASH.render.onScreenChange) {
      DASH.render.onScreenChange(screens[index], prev !== screens[index] ? prev : null);
    }
  }

  function home() {
    const h = indexOf(cfg.homeScreen);
    return h >= 0 ? h : 0;
  }

  // Próxima tela: a fila de atualizações tem prioridade; quando ela acaba, volta à inicial.
  function step() {
    // Itens marcados que ainda não foram vistos (ex.: chegaram enquanto pausado) voltam à fila.
    if (!queue.length && DASH.render && DASH.render.screensWithBadges) {
      DASH.render.screensWithBadges().forEach(function (sc) {
        if (sc !== screens[index].getAttribute("data-screen") && queue.indexOf(sc) < 0) queue.push(sc);
      });
    }
    if (queue.length) {
      const i = indexOf(queue.shift());
      inUpdates = true;
      if (i >= 0) { show(i); return; }
    }
    if (inUpdates) { inUpdates = false; show(home()); return; }
    show(index + 1);
  }

  function next() { show(index + 1); }
  function prev() { show(index - 1); }

  function schedule() {
    clearTimeout(timer);
    timer = paused ? null : setTimeout(function () { step(); schedule(); }, cfg.screenMs);
  }

  function setPaused(p) {
    paused = p;
    document.body.classList.toggle("is-paused", paused);
    if (paused) { clearTimeout(timer); timer = null; }
    else if (queue.length) { step(); schedule(); } // ao retomar, mostra o que chegou durante a pausa
    else schedule();
  }

  // Chamado pelo render quando uma leitura da planilha traz mudanças.
  // names: telas com itens alterados, na ordem da tela; entram no fim da fila.
  function enqueue(names) {
    const current = screens[index] && screens[index].getAttribute("data-screen");
    names.forEach(function (n) {
      if (queue.indexOf(n) < 0 && !(n === current && inUpdates)) queue.push(n);
    });
    if (paused || !queue.length) return;
    // Já passando por atualizações: a tela atual cumpre o tempo dela e a fila segue.
    if (inUpdates) return;
    step();
    schedule();
  }

  // Qualquer input pausa e agenda o retorno ao idle.
  function touchIdle() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { setPaused(false); }, cfg.idleResumeMs);
  }

  function onKey(e) {
    const code = e.keyCode;
    if (code === KEY.RIGHT || code === KEY.DOWN) { setPaused(true); next(); }
    else if (code === KEY.LEFT || code === KEY.UP) { setPaused(true); prev(); }
    else if (code === KEY.ENTER) { setPaused(!paused); }
    else if (code === KEY.BACK) { setPaused(false); e.preventDefault(); return; }
    else return;
    e.preventDefault();
    if (paused) touchIdle();
  }

  function init() {
    screens = Array.prototype.slice.call(document.querySelectorAll(".screen"));
    const dotsEl = document.querySelector("[data-slot=dots]");
    dotsEl.innerHTML = screens.map(function () { return '<span class="dot"></span>'; }).join("");
    dots = Array.prototype.slice.call(dotsEl.children);

    // Abas do topo: uma por tela (nome em data-tab). Mostram onde a rotação está; não são menu.
    const tabsEl = document.querySelector("[data-slot=tabs]");
    if (tabsEl) {
      tabsEl.innerHTML = "";
      tabs = screens.map(function (s) {
        const t = document.createElement("span");
        t.className = "tab";
        t.textContent = s.getAttribute("data-tab") || "";
        tabsEl.appendChild(t);
        return t;
      });
    }

    index = home();
    show(index);
    schedule();
    document.addEventListener("keydown", onKey);

    // Tizen: registra as teclas extras do controle quando rodar como app (plano B).
    try {
      if (window.tizen && tizen.tvinputdevice) {
        ["MediaPlayPause", "ColorF0Red"].forEach(function (k) {
          try { tizen.tvinputdevice.registerKey(k); } catch (err) { /* ignora */ }
        });
      }
    } catch (err) { /* fora do Tizen */ }
  }

  return { init: init, next: next, prev: prev, setPaused: setPaused, enqueue: enqueue,
           getQueue: function () { return queue.slice(); } };
})();
