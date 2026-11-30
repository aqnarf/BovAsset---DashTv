/*
 * INICIALIZAÇÃO
 * Liga escala, dados, rodapé, rotação e o reload diário.
 */
(function () {
  const cfg = DASH.config;
  const f = DASH.format;

  // ---------- Rodapé ----------
  // Texto e estado vêm do componente de rodapé (js/ui.js via DASH.render.status).
  function updateFooter(status) {
    DASH.render.status(status);
  }

  function tickClock() {
    const el = document.querySelector("[data-slot=clock]");
    if (el) el.textContent = f.time(new Date());
  }

  // ---------- Reload diário ----------
  function scheduleDailyReload() {
    const now = new Date();
    const at = new Date(now);
    at.setHours(cfg.dailyReloadAt.hour, cfg.dailyReloadAt.minute, 0, 0);
    if (at <= now) at.setDate(at.getDate() + 1);
    setTimeout(function () { location.reload(); }, at.getTime() - now.getTime());
  }

  // ---------- Boot ----------
  function boot() {
    if (/[?&]debug=1/.test(location.search)) document.body.classList.add("debug");

    DASH.scale.init();
    DASH.rotation.init();

    let lastStatus = { ok: true, lastSuccessAt: null };
    DASH.data.start({
      onUpdate: DASH.render.all,
      onStatus: function (s) { lastStatus = s; updateFooter(s); }
    });

    tickClock();
    setInterval(function () {
      tickClock();
      updateFooter(lastStatus); // reavalia "desatualizado" com o passar do tempo
    }, 15 * 1000);

    scheduleDailyReload();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
