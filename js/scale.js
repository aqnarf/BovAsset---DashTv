/*
 * ESCALA DO CANVAS
 * O layout é desenhado sempre em 1920×1080 e escalado para caber na tela,
 * centralizado, mantendo a proporção 16:9.
 */
window.DASH = window.DASH || {};

DASH.scale = (function () {
  const BASE_W = 1920;
  const BASE_H = 1080;

  function apply() {
    const stage = document.getElementById("stage");
    const w = window.innerWidth;
    const h = window.innerHeight;
    const s = Math.min(w / BASE_W, h / BASE_H);
    const x = Math.round((w - BASE_W * s) / 2);
    const y = Math.round((h - BASE_H * s) / 2);
    stage.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")";
  }

  function init() {
    apply();
    window.addEventListener("resize", apply);
  }

  return { init: init, apply: apply };
})();
