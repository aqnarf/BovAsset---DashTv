/*
 * CURSOR
 * O Samsung Browser mostra o ponteiro quando o mouse ou o controle se mexe.
 * Ele aparece ao mexer e some após IDLE_MS parado, para não cobrir o painel.
 */
(function () {
  var IDLE_MS = 3000;
  var timer = null;

  function show() {
    document.body.classList.remove("cursor-idle");
    clearTimeout(timer);
    timer = setTimeout(function () {
      document.body.classList.add("cursor-idle");
    }, IDLE_MS);
  }

  ["mousemove", "pointermove", "mousedown", "pointerdown"].forEach(function (evt) {
    document.addEventListener(evt, show, { passive: true });
  });
  show();
})();
