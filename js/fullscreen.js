/*
 * TELA CHEIA
 * Botão "Tela cheia" no rodapé e atalhos do controle Samsung.
 * - Botão verde do controle (404) ou tecla F: entra/sai da tela cheia.
 * - Foco no botão + OK: entra/sai (o OK não pausa a rotação nesse caso).
 * A Fullscreen API exige gesto do usuário: tecla do controle conta como gesto.
 * Usa prefixos webkit, porque o Samsung Browser (Chromium antigo) ainda exige.
 */
window.DASH = window.DASH || {};

(function (DASH) {
  var KEY_FULLSCREEN = [404, 70]; // verde do controle Samsung; "F" no teclado
  var KEY_ENTER = 13;
  var btn = null;

  function current() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function enter() {
    var el = document.documentElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return false;
    try {
      var p = req.call(el);
      if (p && p.catch) p.catch(function () { /* navegador recusou: o botão continua disponível */ });
    } catch (err) { return false; }
    return true;
  }

  function exit() {
    var doc = document;
    var fn = doc.exitFullscreen || doc.webkitExitFullscreen;
    if (!fn) return;
    try {
      var p = fn.call(doc);
      if (p && p.catch) p.catch(function () {});
    } catch (err) { /* ignora */ }
  }

  function toggle() {
    if (current()) exit();
    else if (!enter()) {
      // Sem suporte: deixa o rótulo claro em vez de falhar em silêncio.
      if (btn) btn.textContent = "Tela cheia indisponível";
    }
  }

  function label() {
    if (!btn) return;
    btn.textContent = current() ? "Sair da tela cheia" : "⛶ Tela cheia";
    btn.setAttribute("aria-pressed", current() ? "true" : "false");
  }

  // Diagnóstico: mostra o código da última tecla recebida por ~6 s no rodapé.
  // Serve para descobrir qual código o controle da TV envia (ex.: verde = 404).
  var keyBox = null, keyTimer = null;
  function showKey(e) {
    if (!keyBox) keyBox = document.querySelector("[data-slot=lastkey]");
    if (!keyBox) return;
    keyBox.textContent = "Tecla: " + e.keyCode + (e.key ? " (" + e.key + ")" : "");
    keyBox.hidden = false;
    clearTimeout(keyTimer);
    keyTimer = setTimeout(function () { keyBox.hidden = true; }, 6000);
  }

  function init() {
    btn = document.querySelector("[data-slot=fullscreen]");
    if (btn) {
      btn.addEventListener("click", toggle); // clique com ponteiro, se houver
    }

    // Captura antes da rotação: com o foco no botão, OK só alterna a tela cheia.
    document.addEventListener("keydown", function (e) {
      showKey(e);
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (KEY_FULLSCREEN.indexOf(e.keyCode) >= 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (btn && document.activeElement !== btn) btn.focus({ preventScroll: true });
        toggle();
      } else if (e.keyCode === KEY_ENTER && btn && document.activeElement === btn) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggle();
      }
    }, true);

    document.addEventListener("fullscreenchange", label);
    document.addEventListener("webkitfullscreenchange", label);
    label();
  }

  DASH.fullscreen = { init: init, toggle: toggle };
})(window.DASH);
