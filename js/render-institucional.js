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
  // A unidade sai do valor final, para não pular de "mil" para "mi" durante a contagem.
  function unitOf(v) {
    const a = Math.abs(v);
    if (a >= 1e9) return { div: 1e9, digits: 2, unit: "bi" };
    if (a >= 1e6) return { div: 1e6, digits: a < 1e8 ? 2 : 1, unit: "mi" };
    if (a >= 1e3) return { div: 1e3, digits: 0, unit: "mil" };
    return { div: 1, digits: 2, unit: "" };
  }
  function moneyNum(v, u) { u = u || unitOf(v); return f.number(v / u.div, u.digits) + u.unit; }

  // ---------- Efeito dos valores crescendo ----------
  // Ao abrir, cada número conta de zero até o valor; quando a planilha muda um valor,
  // conta do valor anterior até o novo. Duração em config (countUpMs; 0 desliga).
  const shown = {};   // chave -> último valor mostrado
  const anims = {};   // chave -> timer da contagem em curso
  // Relógio próprio (setTimeout + Date.now) em vez de requestAnimationFrame: o rAF para quando
  // a aba fica em segundo plano ou o navegador economiza energia, e o número ficaria em zero.
  const FRAME_MS = 33;
  function ease(t) { return 1 - Math.pow(1 - t, 3); } // começa rápido e assenta devagar
  function countTo(key, to, draw) {
    const from = key in shown ? shown[key] : 0;
    const ms = cfg.countUpMs == null ? 1600 : cfg.countUpMs;
    shown[key] = to;
    if (anims[key]) clearTimeout(anims[key]);
    anims[key] = null;
    if (!ms || from === to) { draw(to); return; }
    const t0 = Date.now();
    function frame() {
      const t = Math.min(1, (Date.now() - t0) / ms);
      draw(t < 1 ? from + (to - from) * ease(t) : to);
      anims[key] = t < 1 ? setTimeout(frame, FRAME_MS) : null;
    }
    frame();
  }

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

  // Número grande: "R$" fixo e a parte numérica contando
  function bigValue(el, key, value) {
    let num = el.querySelector(".inst-num");
    if (!num) {
      el.innerHTML = '<span class="inst-cur">R$</span> <span class="inst-num"></span>';
      num = el.querySelector(".inst-num");
    }
    const u = unitOf(value);
    countTo(key, value, function (v) { num.textContent = moneyNum(v, u); });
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
    bigValue(el, "capital", r.item.value);
    const d = r.item.delta;
    if (d == null || isNaN(d)) { tag.hidden = true; return; }
    const pct = Math.round(d * 100);
    const dir = pct > 0 ? "is-up" : pct < 0 ? "is-down" : "is-flat";
    tag.className = "inst-tag " + dir;
    tag.innerHTML = '<span class="inst-tag-icon">' + (pct > 0 ? "▲" : pct < 0 ? "▼" : "•") + "</span>" +
      '<span class="inst-tag-text"><span class="inst-tag-num"></span>% ' + h.esc(cfg.deltaContext || "") + "</span>";
    const num = tag.querySelector(".inst-tag-num");
    countTo("capital-delta", pct, function (v) { const n = Math.round(v); num.textContent = (n > 0 ? "+" : "") + f.number(n); });
    tag.hidden = false;
  }

  // ---------- Rendimento distribuído ----------
  function rendimento(data) {
    const r = lookup(data, "rendimento");
    setSample("inst-rendimento", r.sample);
    const el = $("inst-rendimento"), hint = $("inst-rendimento-hint");
    if (!r.item) { el.textContent = "—"; hint.textContent = ""; return; }
    bigValue(el, "rendimento", r.item.value);
    hint.textContent = r.item.hint || "Histórico acumulado";
  }

  // ---------- Captação: no mês, no ano e histórica ----------
  // (No Figma a 3ª linha repete "No mês"; o valor é o da captação histórica, então o rótulo é "Histórico".)
  const ROWS = [["capMes", "No mês"], ["capAno", "No ano"], ["capHist", "Histórico"]];
  function captacao(data) {
    const box = $("inst-captacao");
    if (!box.firstChild) {
      box.innerHTML = ROWS.map(function (row) {
        return '<div class="inst-row"><span class="inst-row-label">' + h.esc(row[1]) + "</span>" +
          '<span class="inst-row-value" data-row="' + row[0] + '"></span></div>';
      }).join("");
    }
    let sample = false;
    ROWS.forEach(function (row) {
      const r = lookup(data, row[0]);
      sample = sample || r.sample;
      const el = box.querySelector("[data-row=" + row[0] + "]");
      if (!r.item) { el.textContent = "—"; delete shown[row[0]]; return; }
      const u = unitOf(r.item.value);
      countTo(row[0], r.item.value, function (v) { el.textContent = "R$ " + moneyNum(v, u); });
    });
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

  // Enquanto a 1ª leitura da planilha não termina, a dash mostraria o exemplo e depois
  // contaria de novo com os valores reais. Por isso os números só aparecem depois dessa
  // leitura (com sucesso ou não), e a 1ª contagem espera a tela terminar de aparecer.
  let loading = true;
  let pending = null;
  let firstAt = 0;
  function draw(data) {
    pending = null;
    if (!firstAt) firstAt = Date.now() + (cfg.countUpDelayMs == null ? 500 : cfg.countUpDelayMs);
    const wait = firstAt - Date.now();
    if (wait > 0) { pending = data; setTimeout(function () { if (pending === data) draw(data); }, wait); return; }
    capital(data);
    rendimento(data);
    captacao(data);
  }

  function all(data, helpers) {
    h = helpers;
    start();
    if (loading) { pending = data; return; }
    draw(data);
  }

  // Aviso discreto no rodapé só quando algo está errado (o rodapé padrão fica oculto nesta versão).
  function status(s, stale) {
    loading = !!(s && s.loading);
    if (!loading && pending && h) draw(pending);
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
