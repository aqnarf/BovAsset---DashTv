/*
 * ROTAÇÃO DE TELAS + CONTROLE REMOTO
 * - Idle: troca de tela a cada config.screenMs.
 * - Setas esquerda/direita: pausam e trocam de tela.
 * - Enter (OK): pausa/retoma.
 * - Sem input por config.idleResumeMs: volta ao idle.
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
  let index = 0;
  let paused = false;
  let rotateTimer = null;
  let idleTimer = null;

  function show(i) {
    index = (i + screens.length) % screens.length;
    screens.forEach(function (s, n) { s.classList.toggle("is-active", n === index); });
    dots.forEach(function (d, n) { d.classList.toggle("is-active", n === index); });
  }

  function next() { show(index + 1); }
  function prev() { show(index - 1); }

  function startRotation() {
    stopRotation();
    rotateTimer = setInterval(next, cfg.screenMs);
  }

  function stopRotation() {
    if (rotateTimer) clearInterval(rotateTimer);
    rotateTimer = null;
  }

  function setPaused(p) {
    paused = p;
    document.body.classList.toggle("is-paused", paused);
    if (paused) stopRotation(); else startRotation();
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

    show(0);
    startRotation();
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

  return { init: init, next: next, prev: prev, setPaused: setPaused };
})();
