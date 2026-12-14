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

  function fetchText(base) {
    const url = base + (base.indexOf("?") === -1 ? "?" : "&") + "t=" + Date.now();
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    return fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) {
        if (to) clearTimeout(to);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        // Aba inexistente ou planilha sem acesso: o gviz devolve uma página HTML, não CSV.
        if (/^\s*</.test(text)) throw new Error("resposta não é CSV");
        return text;
      })
      .catch(function (e) { if (to) clearTimeout(to); throw e; });
  }

  function fetchUrl(base) {
    return fetchText(base).then(function (text) { return mapRows(parseCsv(text)); });
  }

  function tryUrls(urls, i) {
    return fetchUrl(urls[i]).catch(function (err) {
      console.warn("[dash] falha em " + urls[i], err);
      if (i + 1 < urls.length) return tryUrls(urls, i + 1);
      throw err;
    });
  }

  // Demonstração da badge "atualizado" sem mexer na planilha: abra com ?simular=1.
  // A cada atualização, um item dos dados de exemplo muda (alterna entre 3 telas).
  const SIMULATE = !!cfg.simulate || /[?&]simular=1/.test(location.search);
  let simStep = 0;
  function simulated() {
    const d = DASH.sampleData, n = ++simStep, copy = {};
    for (const k in d) copy[k] = d[k];
    copy.simulated = true;
    if (DASH.mode === "assessores") {
      // Ranking: o 1º assessor capta mais; a cada 3 leituras muda também uma oferta.
      copy.ranking = d.ranking.map(function (r, i) { return i === 0 ? Object.assign({}, r, { mes: r.mes + 15000 * n }) : r; });
      if (n % 3 === 0) copy.ofertas = d.ofertas.map(function (o, i) { return i === 0 ? Object.assign({}, o, { captado: o.captado + 20000 * n }) : o; });
      return copy;
    }
    const bump = function (list, i, field, delta) {
      const out = list.slice();
      out[i] = Object.assign({}, out[i]);
      out[i][field] += delta;
      return out;
    };
    copy.indicadores = bump(d.indicadores, 0, "value", 12000 * n);  // Tela 1: Captação no mês
    if (n % 3 === 2) copy.produtos = bump(d.produtos, 0, "value", 50000 * n);    // Tela 3: BAGI
    if (n % 3 === 0) copy.assessores = bump(d.assessores, 0, "mes", 5000 * n);   // Tela 4: 1º assessor
    return copy;
  }

  // Planilha em abas: uma URL gviz por aba (cfg.sheetId + cfg.sheetTabs). Uma aba que falhar
  // fica vazia (o painel mostra o exemplo naquele bloco); só falha se todas falharem.
  function tabUrl(name) {
    return "https://docs.google.com/spreadsheets/d/" + cfg.sheetId +
      "/gviz/tq?tqx=out:csv&headers=1&sheet=" + encodeURIComponent(name);
  }
  function fetchTabs() {
    const keys = Object.keys(cfg.sheetTabs);
    let ok = 0;
    return Promise.all(keys.map(function (k) {
      return fetchText(tabUrl(cfg.sheetTabs[k]))
        .then(function (text) { ok++; return parseCsv(text); })
        .catch(function (e) { console.warn("[dash] aba " + cfg.sheetTabs[k] + ":", e); return null; });
    })).then(function (list) {
      if (!ok) throw new Error("Nenhuma aba da planilha respondeu");
      const tabs = {};
      keys.forEach(function (k, i) { tabs[k] = list[i]; });
      return DASH.mode === "assessores" ? DASH.csv.fromTabsAssessores(tabs) : DASH.csv.fromTabs(tabs);
    });
  }

  function fetchOnce() {
    if ((!cfg.dataUrl && !cfg.sheetId) || SIMULATE) {
      succeed(SIMULATE && last ? simulated() : DASH.sampleData, SIMULATE);
      return Promise.resolve();
    }
    return (cfg.sheetId && cfg.sheetTabs ? fetchTabs() : tryUrls(candidateUrls(), 0))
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

  function succeed(data, sample) {
    last = data;
    lastSuccessAt = new Date();
    onUpdate(last);
    onStatus({ ok: true, lastSuccessAt: lastSuccessAt, simulated: !!sample });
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
    if ((cfg.dataUrl || cfg.sheetId) && !SIMULATE && !last) {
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
