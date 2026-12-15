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

  // Data do dia e hora ao vivo, no canto superior direito de todas as telas.
  // Sempre no horário de Brasília, mesmo que a TV esteja em outro fuso.
  // (Substitui o relógio do rodapé e a antiga "data de referência" da planilha.)
  const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function tickClock() {
    const el = document.querySelector("[data-slot=asof]");
    if (!el) return;
    const now = new Date();
    const d = f.brasilia(now); // campos getUTC* = horário de Brasília
    const ss = ("0" + d.getUTCSeconds()).slice(-2);
    if (!el.firstChild || !el.querySelector(".asof-tz")) {
      el.textContent = "";
      el.appendChild(document.createElement("span")).className = "asof-time";
      const tz = el.appendChild(document.createElement("span"));
      tz.className = "asof-tz";
      tz.textContent = "Horário de Brasília";
    }
    el.firstChild.textContent = DIAS[d.getUTCDay()] + ", " + d.getUTCDate() + " " + MESES[d.getUTCMonth()] + " " +
      d.getUTCFullYear() + " · " + f.time(now) + ":" + ss;
    el.hidden = false;
  }

  // ---------- Contador e atualização forçada ----------
  const KEY_REFRESH = [82, 403]; // "R" no teclado; botão vermelho do controle Samsung

  function tickNext() {
    const el = document.querySelector("[data-slot=next]");
    const btn = document.querySelector("[data-slot=refresh]");
    if (!el) return;
    const busy = DASH.data.isBusy();
    const at = DASH.data.getNextRefreshAt();
    if (busy || !at) {
      el.textContent = "Atualizando…";
    } else {
      const s = Math.max(0, Math.round((at - Date.now()) / 1000));
      el.textContent = "Próxima em " + Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
    }
    if (btn) btn.disabled = busy;
  }

  function forceRefresh() {
    DASH.data.refresh();
    tickNext();
  }

  function initRefreshControls() {
    const btn = document.querySelector("[data-slot=refresh]");
    if (btn) btn.addEventListener("click", forceRefresh);
    document.addEventListener("keydown", function (e) {
      if (KEY_REFRESH.indexOf(e.keyCode) >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        forceRefresh();
      }
    });
    tickNext();
    setInterval(tickNext, 1000);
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

    // Versão da dash (?modo=assessores): tira as telas da outra versão antes da rotação começar.
    Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (sc) {
      if ((sc.getAttribute("data-mode") || "publico") !== DASH.mode) sc.parentNode.removeChild(sc);
    });
    document.body.setAttribute("data-mode", DASH.mode);
    if (cfg.title) document.title = cfg.title;
    const modeLabel = document.querySelector("[data-slot=mode-label]");
    if (modeLabel && cfg.modeLabel) modeLabel.textContent = cfg.modeLabel;

    DASH.scale.init();
    DASH.rotation.init();

    let lastStatus = { ok: true, lastSuccessAt: null };
    DASH.data.start({
      onUpdate: DASH.render.all,
      onStatus: function (s) { lastStatus = s; updateFooter(s); },
      onBusy: tickNext
    });
    initRefreshControls();
    DASH.fullscreen.init();

    tickClock();
    setInterval(tickClock, 1000);
    setInterval(function () {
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
