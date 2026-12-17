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
  // Só nos números grandes (Capital ativo e Rendimento distribuído). Ao abrir, cada um conta de zero até o valor; quando a planilha muda um valor,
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
    capHist:   /^captacao (historica|total|acumulada)/,
    investidores: /^investidores( ativos)?$/,
    novos:     /^novos investidores/,
    cresMes:   /^crescimento mensal/,
    cresAno:   /^crescimento anual/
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
    num.textContent = (pct > 0 ? "+" : "") + f.number(pct);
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
      if (!r.item) { el.textContent = "—"; return; }
      el.textContent = "R$ " + moneyNum(r.item.value);
    });
    setSample("inst-captacao", sample);
  }


  // ---------- Formatos curtos ----------
  function pctText(v, digits, signed) {
    const t = f.number(v * 100, digits == null ? 1 : digits) + "%";
    return signed && v > 0 ? "+" + t : t;
  }
  function itemText(item) {
    if (!item) return "—";
    const v = item.value, k = item.format;
    if (k === "currency") return "R$ " + moneyNum(v);
    if (k === "percent") return pctText(v);
    if (k === "percent+") return pctText(v, 1, true);
    if (k === "number+") return (v > 0 ? "+" : "") + f.number(v);
    return f.number(v);
  }

  // Linhas "rótulo · valor" (mesmo visual da Captação)
  function rows(el, list) {
    el.innerHTML = list.map(function (r) {
      return '<div class="inst-row"><span class="inst-row-label">' + h.esc(r[0]) + "</span>" +
        '<span class="inst-row-value">' + h.esc(r[1]) + "</span></div>";
    }).join("");
  }

  // ---------- Linha 2: evolução do capital ativo (área, 12 meses) ----------
  const SVGNS = "http://www.w3.org/2000/svg";
  function evolucao(data) {
    const box = $("inst-evolucao"), note = $("inst-evolucao-note");
    const series = data.series && data.series.capital_ativo ? data.series : DASH.sampleData.series;
    h.block("inst-evolucao").classList.toggle("is-sample", series !== data.series && data !== DASH.sampleData);
    const pts = ((series.capital_ativo || {}).points || []).slice(-12);
    if (pts.length < 2) { box.innerHTML = ""; note.textContent = ""; return; }
    const first = pts[0].value, last = pts[pts.length - 1].value;
    const ch = first ? (last - first) / Math.abs(first) : 0;
    note.innerHTML = '<span class="inst-note-icon ' + (ch >= 0 ? "is-up" : "is-down") + '">' + (ch >= 0 ? "▲" : "▼") + "</span> " +
      h.esc(pctText(ch, 1, true)) + " em " + pts.length + " meses";

    const W = box.clientWidth || 848, H = box.clientHeight || 200, LBL = 28, TOP = 12;
    const ch0 = H - LBL;
    let min = Infinity, max = -Infinity;
    pts.forEach(function (p) { if (p.value < min) min = p.value; if (p.value > max) max = p.value; });
    const lo = Math.max(0, min - (max - min) * 0.25), span = (max - lo) || 1;
    const x = function (i) { return 6 + i * (W - 12) / (pts.length - 1); };
    const y = function (v) { return TOP + (ch0 - TOP) * (1 - (v - lo) / span); };
    let line = "";
    pts.forEach(function (p, i) { line += (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.value).toFixed(1); });
    const area = line + "L" + x(pts.length - 1).toFixed(1) + " " + ch0 + "L" + x(0).toFixed(1) + " " + ch0 + "Z";
    let svg = '<svg xmlns="' + SVGNS + '" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '">' +
      '<line class="inst-chart-base" x1="0" x2="' + W + '" y1="' + ch0 + '" y2="' + ch0 + '"/>' +
      '<path class="inst-chart-area" d="' + area + '"/>' +
      '<path class="inst-chart-line" d="' + line + '"/>' +
      '<circle class="inst-chart-dot" cx="' + x(pts.length - 1).toFixed(1) + '" cy="' + y(last).toFixed(1) + '" r="6"/>';
    pts.forEach(function (p, i) {
      const anchor = i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle";
      svg += '<text class="inst-chart-label' + (i === pts.length - 1 ? " is-last" : "") + '" x="' + x(i).toFixed(1) +
        '" y="' + (H - 6) + '" text-anchor="' + anchor + '">' + h.esc(p.label) + "</text>";
    });
    box.innerHTML = svg + "</svg>";
  }

  // ---------- Linha 1: rendimento distribuído por mês (barras verticais) ----------
  function rendimentoMes(data) {
    const box = $("inst-rendimento-mes"), note = $("inst-rendimento-note");
    const series = data.series && data.series.rendimentos ? data.series : DASH.sampleData.series;
    h.block("inst-rendimento-mes").classList.toggle("is-sample", series !== data.series && data !== DASH.sampleData);
    const pts = ((series.rendimentos || {}).points || []).slice(-(cfg.rendimentoMeses || 6));
    if (!pts.length) { box.innerHTML = ""; note.textContent = ""; return; }
    let max = 0;
    pts.forEach(function (p) { if (p.value > max) max = p.value; });
    const last = pts[pts.length - 1];
    note.textContent = "R$ " + moneyNum(last.value) + " em " + last.label.toLowerCase();
    box.innerHTML = pts.map(function (p, i) {
      const pct = max ? Math.max(2, p.value / max * 78) : 0; // sobra espaço para o valor em cima
      return '<div class="inst-vbar' + (i === pts.length - 1 ? " is-last" : "") + '">' +
        '<span class="inst-vbar-track"><span class="inst-vbar-value">' + h.esc(moneyNum(p.value)) + "</span>" +
        '<span class="inst-vbar-fill" style="height:' + pct.toFixed(1) + '%"></span></span>' +
        '<span class="inst-vbar-label">' + h.esc(p.label) + "</span></div>";
    }).join("");
  }

  // ---------- Linha 2: base de investidores ----------
  function investidores(data) {
    const r = lookup(data, "investidores");
    const novos = lookup(data, "novos"), mes = lookup(data, "cresMes"), ano = lookup(data, "cresAno");
    setSample("inst-investidores", r.sample);
    const el = $("inst-investidores");
    if (r.item) {
      let num = el.querySelector(".inst-num");
      if (!num) { el.innerHTML = '<span class="inst-num"></span>'; num = el.querySelector(".inst-num"); }
      countTo("investidores", r.item.value, function (v) { num.textContent = f.number(Math.round(v)); });
    } else { el.textContent = "—"; delete shown.investidores; }
    $("inst-investidores-hint").textContent = r.item && r.item.hint ? r.item.hint : "Base consolidada de investidores";
    setSample("inst-base", novos.sample || mes.sample || ano.sample);
    rows($("inst-base"), [
      ["Novos no mês", itemText(novos.item)],
      ["Crescimento mensal", itemText(mes.item)],
      ["Crescimento anual", itemText(ano.item)]
    ]);
  }

  // Capital por investidor: barra empilhada + legenda
  function perfil(data) {
    const list = h.pick(data, "perfil", h.block("inst-perfil")) || [];
    const total = list.reduce(function (a, p) { return a + p.value; }, 0) || 1;
    $("inst-perfil-bar").innerHTML = list.map(function (p, i) {
      return '<span class="inst-stack-seg s' + (i % 5) + '" style="width:' + (p.value / total * 100).toFixed(2) + '%"></span>';
    }).join("");
    $("inst-perfil-legend").innerHTML = list.map(function (p, i) {
      return '<span class="inst-legend-item"><span class="inst-legend-dot s' + (i % 5) + '"></span>' +
        h.esc(p.label) + " · " + h.esc(pctText(p.value, 0)) + "</span>";
    }).join("");
  }

  // ---------- Linha 3: portfólio por modelo ----------
  function barRows(el, list, max, labelFn, valueFn) {
    el.innerHTML = list.map(function (it) {
      const w = max ? Math.max(1.5, it.value / max * 100) : 0;
      return '<div class="inst-bar">' + labelFn(it) +
        '<span class="inst-bar-track"><span class="inst-bar-fill" style="width:' + w.toFixed(1) + '%"></span></span>' +
        '<span class="inst-bar-value">' + h.esc(valueFn(it)) + "</span></div>";
    }).join("");
  }
  function portfolio(data) {
    const all = (h.pick(data, "produtos", h.block("inst-portfolio")) || []).slice()
      .sort(function (a, b) { return b.value - a.value; });
    const companies = {};
    all.forEach(function (p) { companies[p.company] = 1; });
    $("inst-portfolio-note").textContent = all.length + " modelos · " + Object.keys(companies).length + " empresas";
    const list = all.slice(0, cfg.maxPortfolio || 7);
    barRows($("inst-portfolio"), list, list.length ? list[0].value : 0, function (p) {
      return '<span class="inst-bar-code">' + h.esc(p.code) + '</span><span class="inst-bar-sub">' + h.esc(p.company) + "</span>";
    }, function (p) { return "R$ " + moneyNum(p.value); });
  }

  // ---------- Linha 3: presença nacional ----------
  function presenca(data) {
    const stats = h.pick(data, "presenca", h.block("inst-presenca")) || [];
    const SHORT = [[/^unidades|^estados|^uf/, "Estados"], [/^munic/, "Municípios"], [/^regi/, "Regiões"]];
    $("inst-presenca").innerHTML = stats.slice(0, 3).map(function (st) {
      let label = st.label;
      SHORT.forEach(function (s2) { if (s2[0].test(norm(st.label))) label = s2[1]; });
      return '<div class="inst-stat"><span class="inst-stat-label">' + h.esc(label) + "</span>" +
        '<span class="inst-stat-value">' + h.esc(f.number(st.value)) +
        (st.detail ? '<span class="inst-stat-detail"> ' + h.esc(st.detail) + "</span>" : "") + "</span></div>";
    }).join("");
    const regs = (h.pick(data, "regioes", null) || []).slice().sort(function (a, b) { return b.value - a.value; });
    barRows($("inst-regioes"), regs, regs.length ? regs[0].value : 0, function (r) {
      return '<span class="inst-bar-code inst-bar-code--wide">' + h.esc(r.label) + "</span>";
    }, function (r) { return pctText(r.value, 1); });
  }

  function avatar(r) { return DASH.photos.html(r.name, r.foto, "inst-avatar", r._i); }

  // ---------- Linha 3: performance da assessoria ----------
  function assessoria(data) {
    const all = h.pick(data, "assessores", h.block("inst-assessoria")) || [];
    const list = all.slice(0, cfg.maxAssessores || 6).map(function (r, i) { return Object.assign({ _i: i }, r); });
    const sum = function (k) { return all.reduce(function (a, r) { return a + (r[k] || 0); }, 0); };
    const m = function (v) { return "R$ " + moneyNum(v); };
    const row = function (cls, c, person) {
      return '<div class="inst-trow ' + cls + '">' + c.map(function (x, i) {
        const pic = i === 0 && person ? avatar(person) : "";
        return '<span class="inst-tcell' + (i === 2 ? " is-focus" : "") + (pic ? " has-avatar" : "") + '">' + pic +
          '<span class="inst-tcell-text">' + h.esc(x) + "</span></span>";
      }).join("") + "</div>";
    };
    $("inst-assessoria").innerHTML =
      row("is-head", ["Assessor", "Clientes", "Mês", "Ano", "Histórico"]) +
      list.map(function (r) { return row("", [r.name, f.number(r.clientes), m(r.mes), m(r.ano), m(r.historico)], r); }).join("") +
      row("is-total", ["Consolidado", f.number(sum("clientes")), m(sum("mes")), m(sum("ano")), m(sum("historico"))]);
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
    if (cfg.showAssessoria === false) document.body.classList.add("inst-sem-assessoria");
    tick();
    setInterval(tick, 1000);
    // Esconde o conteúdo até a entrada (com limite, caso a planilha nunca responda)
    if (cfg.enterMs !== 0) {
      document.body.classList.add("inst-pre");
      setTimeout(function () { document.body.classList.remove("inst-pre"); }, 10000);
    }
  }

  // Entrada leve, só na 1ª vez que os dados aparecem: blocos sobem e surgem em sequência,
  // e as linhas/barras de cada bloco logo depois. As próximas atualizações não animam.
  const ENTER_ITEMS = ".inst-row, .inst-trow, .inst-bar, .inst-vbar, .inst-stat, .inst-legend-item, " +
    ".rank-row, .offer, .notice";
  let entered = false;
  function enter() {
    if (entered) return;
    entered = true;
    const total = cfg.enterMs == null ? 700 : cfg.enterMs;
    if (!total) return;
    const step = cfg.enterStepMs == null ? 90 : cfg.enterStepMs;
    const itemStep = 45;
    const els = [];
    function mark(el, delay) {
      el.style.animationDuration = total + "ms";
      el.style.animationDelay = delay + "ms";
      el.classList.add("inst-enter");
      els.push(el);
    }
    const blocks = Array.prototype.filter.call(document.querySelectorAll(".inst-main .inst-block"), function (b) {
      return !b.querySelector(".inst-block");
    });
    let last = 0;
    blocks.forEach(function (b, i) {
      const d = i * step;
      mark(b, d);
      Array.prototype.forEach.call(b.querySelectorAll(ENTER_ITEMS), function (el, j) {
        const dj = d + 150 + Math.min(j, 10) * itemStep;
        mark(el, dj);
        if (dj > last) last = dj;
      });
      if (d > last) last = d;
    });
    document.body.classList.remove("inst-pre");
    setTimeout(function () {
      els.forEach(function (el) {
        el.classList.remove("inst-enter");
        el.style.animationDuration = "";
        el.style.animationDelay = "";
      });
    }, last + total + 200);
  }

  // Enquanto a 1ª leitura da planilha não termina, a dash mostraria o exemplo e depois
  // contaria de novo com os valores reais. Por isso os números só aparecem depois dessa
  // leitura (com sucesso ou não), e a 1ª contagem espera a tela terminar de aparecer.
  let loading = true;
  let pending = null;
  let firstAt = 0;
  let custom = null; // outra versão (assessores) desenha o próprio conteúdo
  function draw(data) {
    pending = null;
    if (!firstAt) firstAt = Date.now() + (cfg.countUpDelayMs == null ? 500 : cfg.countUpDelayMs);
    const wait = firstAt - Date.now();
    if (wait > 0) { pending = data; setTimeout(function () { if (pending === data) draw(data); }, wait); return; }
    if (custom) { custom(data); enter(); return; }
    capital(data);
    rendimento(data);
    captacao(data);
    rendimentoMes(data);
    evolucao(data);
    investidores(data);
    perfil(data);
    portfolio(data);
    presenca(data);
    if (cfg.showAssessoria !== false) assessoria(data);
    enter();
  }

  function all(data, helpers, drawFn) {
    h = helpers;
    custom = drawFn || null;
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

  // Para a versão dos assessores: contagem e valores no mesmo formato
  function countBig(el, key, value) { bigValue(el, key, value); }
  return { all: all, status: status, countBig: countBig, moneyNum: moneyNum };
})();
