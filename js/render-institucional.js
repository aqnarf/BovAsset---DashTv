/*
 * RENDERIZAÇÃO DA NOVA VERSÃO DO FIGMA (?modo=institucional)
 * Figma: arquivo do site BovAsset, frame "dash" (node 201:8).
 * Uma tela só, com topo (logo, rótulo, data e hora de Brasília), três blocos
 * (Capital ativo, Rendimento distribuído e Captação) e rodapé.
 * Usa os mesmos dados da recepção (aba "Visão geral"). Aparência só no CSS
 * (css/screens-institucional.css).
 */
window.DASH = window.DASH || {};

DASH.renderInstitucional = (function () {
  const f = DASH.format;
  const cfg = DASH.config;
  let h = null; // helpers de render.js: $, pick, block, esc

  const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto",
    "Setembro", "Outubro", "Novembro", "Dezembro"];

  function $(slot) { return document.querySelector("[data-slot=" + slot + "]"); }

  // Mesmo critério de nomes de js/csv.js: minúsculas, sem acento, só letras e números.
  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }

  // Valores como no Figma: "R$ 8,45mi", "R$ 800mil" (sem espaço antes da unidade).
  function money(v) {
    const a = Math.abs(v);
    if (a >= 1e9) return { cur: "R$", num: f.number(v / 1e9, 2) + "bi" };
    if (a >= 1e6) return { cur: "R$", num: f.number(v / 1e6, a < 1e8 ? 2 : 1) + "mi" };
    if (a >= 1e3) return { cur: "R$", num: f.number(v / 1e3, 0) + "mil" };
    return { cur: "R$", num: f.number(v, 2) };
  }
  function moneyText(v) { const m = money(v); return m.cur + " " + m.num; }

  // Cada bloco procura a linha da aba "Visão geral" pelo nome (cards e faixa juntos).
  // Linha ausente na planilha: usa o exemplo e marca o bloco com a etiqueta "exemplo".
  const ITEMS = {
    capital:   /^capital ativo/,
    rendimento: /^rendimentos? distribuidos?/,
    capMes:    /^captacao (no )?mes/,
    capAno:    /^captacao (no )?ano/,
    capHist:   /^captacao (historica|total|acumulada)/
  };
  function lookup(data, key) {
    const re = ITEMS[key];
    const find = function (d) {
      const list = (d.kpis || []).concat(d.indicadores || []);
      for (let i = 0; i < list.length; i++) if (re.test(norm(list[i].label))) return list[i];
      return null;
    };
    const item = find(data);
    if (item || data === DASH.sampleData) return { item: item, sample: false };
    return { item: find(DASH.sampleData), sample: true };
  }

  function setSample(blockName, on) {
    const b = h.block(blockName);
    if (b) b.classList.toggle("is-sample", !!on);
  }

  // ---------- Capital ativo: número em destaque + tag de variação ----------
  function capital(data) {
    const r = lookup(data, "capital");
    setSample("inst-capital", r.sample);
    const el = $("inst-capital"), tag = $("inst-capital-delta");
    if (!r.item) { el.textContent = "—"; tag.hidden = true; return; }
    const m = money(r.item.value);
    el.innerHTML = '<span class="inst-cur">' + m.cur + "</span> " + h.esc(m.num);
    const d = r.item.delta;
    if (d == null || isNaN(d)) { tag.hidden = true; return; }
    const pct = Math.round(d * 100);
    const dir = pct > 0 ? "is-up" : pct < 0 ? "is-down" : "is-flat";
    tag.className = "inst-tag " + dir;
    tag.innerHTML = '<span class="inst-tag-icon">' + (pct > 0 ? "▲" : pct < 0 ? "▼" : "•") + "</span>" +
      '<span class="inst-tag-text">' + (pct > 0 ? "+" : "") + h.esc(f.number(pct)) + "% " + h.esc(cfg.deltaContext || "") + "</span>";
    tag.hidden = false;
  }

  // ---------- Rendimento distribuído ----------
  function rendimento(data) {
    const r = lookup(data, "rendimento");
    setSample("inst-rendimento", r.sample);
    const el = $("inst-rendimento"), hint = $("inst-rendimento-hint");
    if (!r.item) { el.textContent = "—"; hint.textContent = ""; return; }
    const m = money(r.item.value);
    el.innerHTML = '<span class="inst-cur">' + m.cur + "</span> " + h.esc(m.num);
    hint.textContent = r.item.hint || "Histórico acumulado";
  }

  // ---------- Captação: no mês, no ano e histórica ----------
  // (No Figma a 3ª linha repete "No mês"; o valor é o da captação histórica, então o rótulo é "Histórico".)
  const ROWS = [["capMes", "No mês"], ["capAno", "No ano"], ["capHist", "Histórico"]];
  function captacao(data) {
    let sample = false;
    $("inst-captacao").innerHTML = ROWS.map(function (row) {
      const r = lookup(data, row[0]);
      sample = sample || r.sample;
      return '<div class="inst-row"><span class="inst-row-label">' + h.esc(row[1]) + "</span>" +
        '<span class="inst-row-value">' + (r.item ? h.esc(moneyText(r.item.value)) : "—") + "</span></div>";
    }).join("");
    setSample("inst-captacao", sample);
  }

  // ---------- Topo: data e hora de Brasília ----------
  function tick() {
    const now = new Date();
    const b = f.brasilia(now);
    const date = $("inst-date"), time = $("inst-time");
    if (date) date.textContent = b.getUTCDate() + " de " + MESES[b.getUTCMonth()] + " de " + b.getUTCFullYear();
    if (time) time.textContent = f.time(now);
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;
    $("inst-label").textContent = cfg.headerLabel || "";
    $("inst-version").textContent = cfg.versionLabel || "";
    tick();
    setInterval(tick, 1000);
  }

  function all(data, helpers) {
    h = helpers;
    start();
    capital(data);
    rendimento(data);
    captacao(data);
  }

  // Aviso discreto no rodapé só quando algo está errado (o rodapé padrão fica oculto nesta versão).
  function status(s, stale) {
    const el = $("inst-status");
    if (!el) return;
    let text = "";
    if (s && s.sample) text = s.loading ? "Carregando dados…" : "Sem conexão com a planilha · dados de exemplo";
    else if (s && s.simulated) text = "Simulação de atualização";
    else if (stale && s && s.lastSuccessAt) text = "Dados desatualizados · última leitura às " + f.time(s.lastSuccessAt);
    el.textContent = text;
    el.hidden = !text;
  }

  return { all: all, status: status };
})();
