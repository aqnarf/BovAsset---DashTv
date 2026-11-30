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
  let onBusy = function () {};

  function mapRows(rows) { return DASH.csv.toModel(rows); }
  function parseCsv(text) { return DASH.csv.parse(text); }

  // URLs tentadas em ordem. O /export do Google redireciona para outro domínio e,
  // em alguns navegadores (inclusive TVs), o redirect falha por CORS. O endpoint
  // gviz responde com CORS liberado para planilhas compartilhadas por link, e
  // /pub?output=csv é o formato "Publicar na web".
  function candidateUrls() {
    const urls = [cfg.dataUrl];
    const m = /\/spreadsheets\/d\/([\w-]+)/.exec(cfg.dataUrl || "");
    if (m && m[1] !== "e") {  // links /d/e/... (publicados) não têm ID derivável
      const g = /[?&]gid=(\d+)/.exec(cfg.dataUrl);
      const gid = g ? g[1] : "0";
      urls.push("https://docs.google.com/spreadsheets/d/" + m[1] + "/gviz/tq?tqx=out:csv&gid=" + gid);
      urls.push("https://docs.google.com/spreadsheets/d/" + m[1] + "/pub?gid=" + gid + "&single=true&output=csv");
    }
    return urls.filter(function (u, i, a) { return u && a.indexOf(u) === i; });
  }

  function fetchUrl(base) {
    const url = base + (base.indexOf("?") === -1 ? "?" : "&") + "t=" + Date.now();
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    return fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) {
        if (to) clearTimeout(to);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) { return mapRows(parseCsv(text)); })
      .catch(function (e) { if (to) clearTimeout(to); throw e; });
  }

  function tryUrls(urls, i) {
    return fetchUrl(urls[i]).catch(function (err) {
      console.warn("[dash] falha em " + urls[i], err);
      if (i + 1 < urls.length) return tryUrls(urls, i + 1);
      throw err;
    });
  }

  function fetchOnce() {
    if (!cfg.dataUrl) {
      succeed(DASH.sampleData);
      return Promise.resolve();
    }
    return tryUrls(candidateUrls(), 0)
      .then(function (data) { succeed(data); })
      .catch(function (err) {
        console.warn("[dash] falha ao buscar dados:", err);
        // Primeira carga falhou: mostra os dados de exemplo em vez de ficar em branco.
        if (!last || last === DASH.sampleData) {
          last = DASH.sampleData;
          onUpdate(last);
          onStatus({ ok: false, sample: true, lastSuccessAt: null, error: err });
          return;
        }
        onStatus({ ok: false, lastSuccessAt: lastSuccessAt, error: err });
      });
  }

  function succeed(data) {
    last = data;
    lastSuccessAt = new Date();
    onUpdate(last);
    onStatus({ ok: true, lastSuccessAt: lastSuccessAt });
  }

  // Agenda a próxima busca. Cada busca (automática ou forçada) reinicia o relógio,
  // então o contador do rodapé sempre mostra o tempo até a próxima.
  let timer = null;
  let nextAt = null;   // Date.now() previsto da próxima busca; null enquanto busca
  let busy = false;

  function schedule() {
    clearTimeout(timer);
    nextAt = Date.now() + cfg.refreshMs;
    timer = setTimeout(refreshNow, cfg.refreshMs);
  }

  // Busca agora (usada pelo timer, pelo botão e pela tecla do controle).
  function refreshNow() {
    if (busy) return Promise.resolve();
    busy = true;
    clearTimeout(timer);
    nextAt = null;
    onBusy(true);
    return fetchOnce().then(function () {
      busy = false;
      onBusy(false);
      schedule();
    });
  }

  function start(handlers) {
    onUpdate = handlers.onUpdate || onUpdate;
    onStatus = handlers.onStatus || onStatus;
    onBusy = handlers.onBusy || onBusy;
    // Mostra o exemplo já no boot; os dados reais substituem assim que chegarem.
    if (cfg.dataUrl && !last) {
      last = DASH.sampleData;
      onUpdate(last);
      onStatus({ ok: false, sample: true, loading: true, lastSuccessAt: null });
    }
    refreshNow();
  }

  return {
    start: start,
    refresh: refreshNow,
    parseCsv: parseCsv,
    getLast: function () { return last; },
    getLastSuccessAt: function () { return lastSuccessAt; },
    getNextRefreshAt: function () { return nextAt; },
    isBusy: function () { return busy; }
  };
})();
