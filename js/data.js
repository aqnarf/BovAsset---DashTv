/*
 * DADOS
 * - Sem dataUrl: usa os dados fixos (fase 2/3).
 * - Com dataUrl: fetch periódico do CSV com cache-busting (?t=...),
 *   sem recarregar a página. Em falha, mantém o último valor bom.
 *
 * Parser e mapeamento CSV -> objeto ficam em js/csv.js (esquema em docs/fonte-de-dados.md).
 */
window.DASH = window.DASH || {};

DASH.data = (function () {
  const cfg = DASH.config;
  let last = null;          // último conjunto de dados válido
  let lastSuccessAt = null; // Date do último sucesso
  let onUpdate = function () {};
  let onStatus = function () {};

  function mapRows(rows) { return DASH.csv.toModel(rows); }
  function parseCsv(text) { return DASH.csv.parse(text); }

  function fetchOnce() {
    if (!cfg.dataUrl) {
      succeed(DASH.sampleData);
      return Promise.resolve();
    }
    const sep = cfg.dataUrl.indexOf("?") === -1 ? "?" : "&";
    const url = cfg.dataUrl + sep + "t=" + Date.now();
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : null;
    return fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) {
        if (to) clearTimeout(to);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) { succeed(mapRows(parseCsv(text))); })
      .catch(function (err) {
        console.warn("[dash] falha ao buscar dados, mantendo o último valor:", err);
        onStatus({ ok: false, lastSuccessAt: lastSuccessAt, error: err });
      });
  }

  function succeed(data) {
    last = data;
    lastSuccessAt = new Date();
    onUpdate(last);
    onStatus({ ok: true, lastSuccessAt: lastSuccessAt });
  }

  function start(handlers) {
    onUpdate = handlers.onUpdate || onUpdate;
    onStatus = handlers.onStatus || onStatus;
    fetchOnce();
    setInterval(fetchOnce, cfg.refreshMs);
  }

  return {
    start: start,
    refresh: fetchOnce,
    parseCsv: parseCsv,
    getLast: function () { return last; },
    getLastSuccessAt: function () { return lastSuccessAt; }
  };
})();
