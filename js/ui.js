/*
 * EXTENSÕES DE FORMATAÇÃO usadas pelos componentes.
 * Estende DASH.format (js/format.js) sem mudar a API existente.
 */
(function (DASH) {
  var F = DASH.format;
  var LOCALE = (DASH.config && DASH.config.locale) || "pt-BR";
  function num(v, d) { return v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d }); }

  // Até "d" casas, sem zeros à direita: 2,5 / 8,45 / 10
  function numMax(v, d) { return v.toLocaleString(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: d }); }

  // Compacto para eixos e rótulos: 8,45 mi / 820 mil / 482
  F.compact = function (v) {
    var a = Math.abs(v);
    if (a >= 1e9) return numMax(v / 1e9, a < 1e10 ? 2 : 1) + " bi";
    if (a >= 1e6) return numMax(v / 1e6, a < 1e7 ? 2 : 1) + " mi";
    if (a >= 1e4) return num(v / 1e3, 0) + " mil";
    return num(v, 0);
  };

  // Rótulo curto do gráfico (sem "R$", que já está no título da tela)
  F.axis = function (v, format) {
    if (format === "percent") return num(v * 100, Math.abs(v) < 0.1 && v !== 0 ? 1 : 0) + "%";
    return F.compact(v);
  };

  // Variação com sinal explícito. KPI em % varia em pontos percentuais.
  F.delta = function (d, format) {
    var sign = d > 0 ? "+" : d < 0 ? "−" : "";
    return sign + num(Math.abs(d) * 100, 1) + (format === "percent" ? " p.p." : "%");
  };

  F.dateShort = function (date) {
    var b = F.brasilia(date);
    return ("0" + b.getUTCDate()).slice(-2) + "/" + ("0" + (b.getUTCMonth() + 1)).slice(-2);
  };

  // value() tolerante: "—" para vazio/NaN e suporte a formato "text" da planilha
  // Formato terminado em "+" (ex.: "percent+", "number+") mostra o sinal: +8,0% / +24
  var baseValue = F.value;
  F.value = function (v, format) {
    if (format === "text") return v == null ? "—" : String(v);
    if (v === null || v === undefined || isNaN(v)) return "—";
    format = format || "number";
    if (format.charAt(format.length - 1) === "+") {
      var out = baseValue(Math.abs(v), format.slice(0, -1));
      return (v > 0 ? "+" : v < 0 ? "−" : "") + out;
    }
    return baseValue(v, format);
  };

  // "Posição de 21 jan 2025 · 10:24"
  var MES = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  F.dateLong = function (date) {
    return date.getDate() + " " + MES[date.getMonth()] + " " + date.getFullYear() + " · " + F.time(date);
  };
})(window.DASH);

/*
 * COMPONENTES VISUAIS (fase 3)
 * KPI, indicador de variação, gráfico de linha/barras (SVG) e rodapé.
 *
 * Regras:
 * - Nenhuma cor, fonte ou medida visual aqui. Tudo vem de classes CSS (css/components.css)
 *   que usam os tokens de css/tokens.css. Trocar o design = trocar tokens/CSS.
 * - Cada componente é criado uma vez e depois só recebe update(dados): sem recriar DOM a cada
 *   atualização, para a página rodar 24 h sem acumular memória.
 * - Gráfico em SVG próprio (sem biblioteca): nítido em qualquer escala da TV, cores via CSS.
 */
window.DASH = window.DASH || {};

(function (DASH) {
  var F = DASH.format;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var FLAT_EPSILON = 0.0005; // |variação| abaixo disso conta como estável (●)

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function svg(tag, attrs, cls) {
    var n = document.createElementNS(SVG_NS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) n.setAttribute(k, attrs[k]);
    if (cls) n.setAttribute("class", cls);
    return n;
  }

  // Marca o elemento por um instante quando o valor muda (o CSS decide como destacar).
  function flagChange(node, before, after) {
    if (before === after || before === "") return;
    node.classList.remove("is-changed");
    void node.offsetWidth; // reinicia a animação
    node.classList.add("is-changed");
  }

  /* ======================================================================
   * Indicador de variação
   * opts: { format, invert, context }
   *   invert: true quando subir é ruim (ex.: resgates, custos)
   *   context: comparação explícita, ex.: "vs mês anterior"
   * ==================================================================== */
  function Delta(opts) {
    this.opts = opts || {};
    this.root = el("div", "delta-row");
    this.badge = el("span", "delta");
    this.context = el("span", "delta-context");
    this.root.appendChild(this.badge);
    this.root.appendChild(this.context);
  }

  Delta.prototype.update = function (d, opts) {
    if (opts) for (var k in opts) this.opts[k] = opts[k];
    var o = this.opts;
    var dir = d == null || isNaN(d) ? "none" : Math.abs(d) < FLAT_EPSILON ? "flat" : d > 0 ? "up" : "down";
    var good = dir === "flat" || dir === "none" ? "neutral"
      : (dir === "up") !== !!o.invert ? "positive" : "negative";

    this.badge.className = "delta is-" + dir + " tone-" + good;
    this.badge.textContent = dir === "none" ? "—" : dir === "flat" ? "estável" : F.delta(d, o.format);
    this.context.textContent = o.context || "";
    this.root.hidden = dir === "none" && !o.context;
  };

  // Número com a unidade em <span class="kpi-unit"> ("R$", "mi", "mil", "bi", "%"),
  // para o CSS poder diminuir a unidade no número principal. O texto continua o mesmo.
  var UNIT_RE = /^(R\$\s)?(.*?)(\s(?:mi|mil|bi)|%)?$/;
  function setValueText(node, text) {
    var m = UNIT_RE.exec(text);
    while (node.firstChild) node.removeChild(node.firstChild);
    if (!m || (!m[1] && !m[3])) { node.textContent = text; return; }
    if (m[1]) node.appendChild(el("span", "kpi-unit kpi-unit--pre", m[1]));
    node.appendChild(document.createTextNode(m[2]));
    if (m[3]) node.appendChild(el("span", "kpi-unit kpi-unit--post", m[3]));
  }

  /* ======================================================================
   * Card de KPI
   * data: { label, value, format, delta, deltaContext, invert, hint, spark: [números] }
   * opts: { hero: true } para o número principal da tela (maior, ocupa mais espaço)
   * ==================================================================== */
  function KpiCard(data, opts) {
    opts = opts || {};
    this.root = el("article", "kpi-card" + (opts.hero ? " kpi-card--hero" : ""));
    this.label = el("header", "kpi-label");
    this.value = el("div", "kpi-value");
    this.hint = el("div", "kpi-hint");
    this.delta = new Delta();
    this.sparkBox = el("div", "kpi-spark");

    var body = el("div", "kpi-body");
    body.appendChild(this.value);
    body.appendChild(this.delta.root);

    this.root.appendChild(this.label);
    this.root.appendChild(body);
    this.root.appendChild(this.hint);
    this.root.appendChild(this.sparkBox);
    this.spark = null;
    if (data) this.update(data);
  }

  KpiCard.prototype.update = function (d) {
    var before = this.value.textContent;
    this.label.textContent = d.label || "";
    setValueText(this.value, F.value(d.value, d.format));
    this.root.setAttribute("data-kpi", d.id || "");
    flagChange(this.value, before, this.value.textContent);

    this.delta.update(d.delta, { format: d.format, invert: !!d.invert, context: d.deltaContext || "" });

    this.hint.textContent = d.hint || "";
    this.hint.hidden = !d.hint;

    if (d.spark && d.spark.length > 1) {
      if (!this.spark) this.spark = new Sparkline(this.sparkBox);
      this.spark.update(d.spark);
      this.sparkBox.hidden = false;
    } else {
      this.sparkBox.hidden = true;
    }
  };

  /* ======================================================================
   * Escala "bonita" para o eixo Y (1, 2, 2.5, 5 × 10^n)
   * ==================================================================== */
  function niceStep(range, count) {
    var raw = range / Math.max(count, 1);
    var pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var steps = [1, 2, 2.5, 5, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * pow >= raw) return steps[i] * pow;
    return 10 * pow;
  }

  function niceDomain(values, zeroBased, ticks) {
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    if (zeroBased) min = Math.min(0, min);
    if (min === max) { max = max + (Math.abs(max) || 1); }
    var step = niceStep(max - min, ticks);
    var lo = Math.floor(min / step) * step;
    var hi = Math.ceil(max / step) * step;
    var t = [];
    for (var v = lo; v <= hi + step / 2; v += step) t.push(v);
    return { min: lo, max: hi, ticks: t };
  }

  /* ======================================================================
   * Gráfico de linha ou barras (uma série)
   * opts: { type: "line" | "bar", format, reference: { value, label } | "average",
   *         title, subtitle, highlight: "last" (padrão) | "max", yAxis: true | false }
   * data: [{ label, value }]
   * O último ponto é o "agora": destacado e com rótulo direto (sem hover na TV).
   * ==================================================================== */
  function Chart(container, opts) {
    this.opts = opts || {};
    // Monta dentro do container recebido (ex.: o slot data-slot="monthly" do index.html).
    this.root = container || el("div");
    this.root.classList.add("chart");
    while (this.root.firstChild) this.root.removeChild(this.root.firstChild);
    this.head = el("header", "chart-head");
    this.title = el("h2", "chart-title");
    this.subtitle = el("p", "chart-subtitle");
    this.head.appendChild(this.title);
    this.head.appendChild(this.subtitle);
    this.plot = el("div", "chart-plot");
    this.svg = svg("svg", { "aria-hidden": "true" }, "chart-svg");
    this.plot.appendChild(this.svg);
    this.root.appendChild(this.head);
    this.root.appendChild(this.plot);
    this.data = [];
  }

  // Medidas internas do gráfico em px do canvas 1920×1080. Lidas do CSS quando possível.
  function cssPx(node, name, fallback) {
    var v = parseFloat(getComputedStyle(node).getPropertyValue(name));
    return isNaN(v) ? fallback : v;
  }

  Chart.prototype.update = function (data, opts) {
    if (opts) for (var k in opts) this.opts[k] = opts[k];
    if (data) this.data = data;
    var o = this.opts;
    this.title.textContent = o.title || "";
    this.subtitle.textContent = o.subtitle || "";
    this.subtitle.hidden = !o.subtitle;
    this.head.hidden = !o.title && !o.subtitle;
    this.root.setAttribute("data-type", o.type || "bar");
    this.render();
  };

  Chart.prototype.render = function () {
    var o = this.opts, data = this.data, s = this.svg;
    while (s.firstChild) s.removeChild(s.firstChild);
    if (!data || !data.length) return;

    // offsetWidth ignora o transform: scale() do palco, então mede em px do canvas.
    var W = this.plot.offsetWidth, H = this.plot.offsetHeight;
    if (!W || !H) return;
    s.setAttribute("viewBox", "0 0 " + W + " " + H);
    s.setAttribute("width", W);
    s.setAttribute("height", H);

    var showY = o.yAxis !== false;
    var padL = showY ? cssPx(this.root, "--chart-pad-left", 112) : cssPx(this.root, "--chart-pad-right", 24);
    var padB = cssPx(this.root, "--chart-pad-bottom", 56);
    var padT = cssPx(this.root, "--chart-pad-top", 64);
    var padR = cssPx(this.root, "--chart-pad-right", 24);
    var isBar = (o.type || "bar") === "bar";

    var values = data.map(function (d) { return d.value; });
    var ref = null;
    if (o.reference === "average") {
      ref = { value: values.reduce(function (a, b) { return a + b; }, 0) / values.length, label: "média" };
    } else if (o.reference && o.reference.value != null) {
      ref = o.reference;
    }
    var dom = niceDomain(ref ? values.concat([ref.value]) : values, isBar, 4);

    var x0 = padL, x1 = W - padR, y0 = H - padB, y1 = padT;
    function y(v) { return y0 - (v - dom.min) / (dom.max - dom.min) * (y0 - y1); }
    var band = (x1 - x0) / data.length;
    function xc(i) { return x0 + band * (i + 0.5); }

    // Grade e eixo Y (recessivos)
    var grid = svg("g", {}, "chart-grid");
    dom.ticks.forEach(function (t) {
      var yy = Math.round(y(t)) + 0.5;
      var isBase = t === 0 || t === dom.min;
      if (!showY && !isBase) return;
      grid.appendChild(svg("line", { x1: x0, x2: x1, y1: yy, y2: yy }, isBase ? "chart-baseline" : "chart-gridline"));
      if (!showY) return;
      var lab = svg("text", { x: x0 - 16, y: yy, "text-anchor": "end", "dominant-baseline": "middle" }, "chart-axis-label");
      lab.textContent = F.axis(t, o.format);
      grid.appendChild(lab);
    });
    s.appendChild(grid);

    // Ponto em destaque: o último ("agora") ou o maior (categorias, ex.: faixas de aplicação)
    var hi = data.length - 1;
    if (o.highlight === "max") values.forEach(function (v, i) { if (v > values[hi]) hi = i; });

    // Eixo X
    // Sem espaço para todos os rótulos (ex.: 12 meses num gráfico pequeno): mostra um sim,
    // um não, sempre incluindo o último.
    var every = band < cssPx(this.root, "--chart-min-label-band", 56) ? 2 : 1;
    var xa = svg("g", {}, "chart-x");
    data.forEach(function (d, i) {
      if ((data.length - 1 - i) % every) return;
      var t = svg("text", { x: xc(i), y: H - 8, "text-anchor": "middle" },
        "chart-axis-label" + (i === hi ? " is-current" : ""));
      t.textContent = d.label;
      xa.appendChild(t);
    });
    s.appendChild(xa);

    var marks = svg("g", {}, "chart-marks");
    var labels = svg("g", {}, "chart-labels");
    var last = data.length - 1;

    if (isBar) {
      var bw = Math.min(band * 0.62, cssPx(this.root, "--chart-bar-max", 160));
      var r = cssPx(this.root, "--chart-bar-radius", 8);
      data.forEach(function (d, i) {
        var top = y(Math.max(d.value, 0)), bot = y(Math.min(d.value, 0));
        var h = Math.max(bot - top, 1), x = xc(i) - bw / 2, rr = Math.min(r, h);
        // Barra com cantos arredondados só na ponta do dado, ancorada na base.
        var p = "M" + x + "," + bot + "V" + (top + rr) + "Q" + x + "," + top + " " + (x + rr) + "," + top +
          "H" + (x + bw - rr) + "Q" + (x + bw) + "," + top + " " + (x + bw) + "," + (top + rr) + "V" + bot + "Z";
        marks.appendChild(svg("path", { d: p }, "chart-bar" + (i === hi ? " is-current" : "")));
        var t = svg("text", { x: xc(i), y: top - 14, "text-anchor": "middle" },
          "chart-value-label" + (i === hi ? " is-current" : ""));
        t.textContent = F.axis(d.value, o.format);
        labels.appendChild(t);
      });
    } else {
      var pts = data.map(function (d, i) { return [xc(i), y(d.value)]; });
      var line = pts.map(function (p, i) { return (i ? "L" : "M") + p[0] + "," + p[1]; }).join("");
      var area = line + "L" + pts[last][0] + "," + y0 + "L" + pts[0][0] + "," + y0 + "Z";
      marks.appendChild(svg("path", { d: area }, "chart-area"));
      marks.appendChild(svg("path", { d: line }, "chart-line"));
      var lp = pts[last];
      marks.appendChild(svg("circle", { cx: lp[0], cy: lp[1], r: cssPx(this.root, "--chart-marker-r", 10) }, "chart-marker is-current"));
      var t = svg("text", { x: lp[0], y: lp[1] - 28, "text-anchor": "middle" }, "chart-value-label is-current");
      t.textContent = F.axis(data[last].value, o.format);
      labels.appendChild(t);
    }
    s.appendChild(marks);

    // Linha de referência (ex.: média do período): dá contexto ao número de agora.
    if (ref) {
      var ry = Math.round(y(ref.value)) + 0.5;
      var g = svg("g", {}, "chart-reference");
      g.appendChild(svg("line", { x1: x0, x2: x1, y1: ry, y2: ry }, "chart-reference-line"));
      var rt = svg("text", { x: x0 + 12, y: ry - 12 }, "chart-reference-label");
      rt.textContent = (ref.label || "referência") + " " + F.axis(ref.value, o.format);
      g.appendChild(rt);
      s.appendChild(g);
    }
    s.appendChild(labels);
  };

  /* ======================================================================
   * Sparkline (mini tendência dentro do card de KPI)
   * ==================================================================== */
  function Sparkline(container) {
    this.svg = svg("svg", { "aria-hidden": "true" }, "sparkline");
    container.appendChild(this.svg);
  }

  Sparkline.prototype.update = function (values) {
    var s = this.svg, box = s.parentNode;
    while (s.firstChild) s.removeChild(s.firstChild);
    var W = box.offsetWidth, H = box.offsetHeight;
    if (!W || !H) return;
    s.setAttribute("viewBox", "0 0 " + W + " " + H);
    s.setAttribute("width", W); s.setAttribute("height", H);
    var pad = 8, min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    if (min === max) { min -= 1; max += 1; }
    var pts = values.map(function (v, i) {
      return [pad + i * (W - 2 * pad) / (values.length - 1), H - pad - (v - min) / (max - min) * (H - 2 * pad)];
    });
    s.appendChild(svg("path", { d: pts.map(function (p, i) { return (i ? "L" : "M") + p[0] + "," + p[1]; }).join("") }, "sparkline-line"));
    var lp = pts[pts.length - 1];
    s.appendChild(svg("circle", { cx: lp[0], cy: lp[1], r: 6 }, "sparkline-dot"));
  };

  /* ======================================================================
   * Rodapé de última atualização
   * Usa os elementos de .footer se já existirem no HTML; senão cria.
   *   setUpdated(data, { stale, offline })
   *   setScreens(total, ativa)  setPaused(bool)  setSource(texto)
   * ==================================================================== */
  function Footer(root) {
    this.root = root || el("footer", "footer");
    this.updated = this.find("footer-updated", "div");
    this.source = this.find("footer-source", "div");
    this.status = this.find("footer-status", "div");
    this.paused = this.root.querySelector(".paused-badge") || this.status.appendChild(el("span", "paused-badge", "Pausado"));
    this.dots = this.root.querySelector(".dots") || this.status.appendChild(el("div", "dots"));
    // a fonte fica entre "atualizado" e o status
    if (this.source.parentNode === this.root && this.source.nextSibling !== this.status) this.root.insertBefore(this.source, this.status);
  }

  Footer.prototype.find = function (cls, tag) {
    return this.root.querySelector("." + cls) || this.root.appendChild(el(tag, cls));
  };

  Footer.prototype.setUpdated = function (date, state) {
    state = state || {};
    var stale = !!(state.stale || state.offline);
    this.updated.className = "footer-updated" + (stale ? " is-stale" : "");
    if (!date) {
      this.updated.textContent = "Aguardando dados…";
    } else if (stale) {
      // Ícone + texto: o estado não depende só da cor.
      var sameDay = new Date().toDateString() === date.toDateString();
      this.updated.textContent = "⚠ Sem conexão · mostrando dados de " +
        (sameDay ? "" : F.dateShort(date) + " ") + F.time(date);
    } else {
      this.updated.textContent = "Atualizado às " + F.time(date);
    }
  };

  Footer.prototype.setSource = function (text) {
    this.source.textContent = text || "";
    this.source.hidden = !text;
  };

  Footer.prototype.setScreens = function (total, active) {
    var d = this.dots;
    while (d.children.length < total) d.appendChild(el("span", "dot"));
    while (d.children.length > total) d.removeChild(d.lastChild);
    for (var i = 0; i < total; i++) d.children[i].className = "dot" + (i === active ? " is-active" : "");
  };

  Footer.prototype.setPaused = function (on) {
    this.root.classList.toggle("is-paused", !!on);
  };


  /* ======================================================================
   * Lista de barras horizontais (ex.: distribuição por região)
   * items: [{ label, value, sub }]   opts: { format, max }
   * A barra é proporcional ao maior valor (ou a opts.max). O maior item fica em destaque.
   * ==================================================================== */
  function BarList(container) {
    this.root = container;
    this.root.classList.add("barlist");
  }

  BarList.prototype.update = function (items, opts) {
    opts = opts || {};
    var r = this.root;
    while (r.firstChild) r.removeChild(r.firstChild);
    var max = opts.max || Math.max.apply(null, items.map(function (d) { return d.value; }).concat([0])) || 1;
    var top = 0;
    items.forEach(function (d, i) { if (d.value > items[top].value) top = i; });
    var out = [];
    items.forEach(function (d, i) {
      var row = el("div", "barlist-row" + (i === top ? " is-top" : ""));
      var name = el("div", "barlist-label", d.label);
      var track = el("div", "barlist-track");
      var fill = el("div", "barlist-fill" + (d.cat ? " cat-" + d.cat : ""));
      fill.style.width = Math.max(0, Math.min(1, d.value / max)) * 100 + "%";
      track.appendChild(fill);
      var val = el("div", "barlist-value", F.value(d.value, opts.format));
      if (d.sub) val.appendChild(el("span", "barlist-sub", d.sub));
      row.appendChild(name); row.appendChild(track); row.appendChild(val);
      r.appendChild(row);
      out.push(row);
    });
    return out; // linhas na ordem dos itens (para marcar "atualizado")
  };

  /* ======================================================================
   * Barra empilhada 100% (parte do todo) + legenda
   * items: [{ label, value }]   opts: { format }
   * ==================================================================== */
  function StackBar(container) {
    this.root = container;
    this.root.classList.add("stackbar");
    this.bar = el("div", "stackbar-bar");
    this.legend = el("div", "stackbar-legend");
    this.root.appendChild(this.bar);
    this.root.appendChild(this.legend);
  }

  StackBar.prototype.update = function (items, opts) {
    opts = opts || {};
    var b = this.bar, l = this.legend;
    while (b.firstChild) b.removeChild(b.firstChild);
    while (l.firstChild) l.removeChild(l.firstChild);
    var total = items.reduce(function (a, d) { return a + d.value; }, 0) || 1;
    var out = [];
    items.forEach(function (d, i) {
      var cat = " cat-" + ((i % 6) + 1);
      var seg = el("div", "stackbar-seg" + cat);
      seg.style.width = d.value / total * 100 + "%";
      b.appendChild(seg);
      var item = el("div", "stackbar-item");
      var head = el("div", "stackbar-name");
      head.appendChild(el("span", "swatch" + cat));
      head.appendChild(document.createTextNode(d.label));
      item.appendChild(head);
      item.appendChild(el("div", "stackbar-value", F.value(d.value, opts.format)));
      item.appendChild(el("div", "stackbar-share", F.percent(d.value / total)));
      l.appendChild(item);
      out.push(item);
    });
    return out;
  };

  /* ======================================================================
   * Tabela simples
   * columns: [{ key, label, format, cls, render, renderTotal }]  (renderTotal: usa render também na linha de total)   rows: [objeto]   total: objeto | null
   * Coluna com cls "is-focus" é a leitura principal (ex.: o mês corrente).
   * ==================================================================== */
  function Table(container, columns) {
    this.root = container;
    this.columns = columns;
    this.root.classList.add("dtable");
  }

  Table.prototype.update = function (rows, total) {
    var cols = this.columns, r = this.root;
    while (r.firstChild) r.removeChild(r.firstChild);
    function line(cls, cellFn) {
      var tr = el("div", "dtable-row " + cls);
      cols.forEach(function (c) { tr.appendChild(cellFn(c)); });
      r.appendChild(tr);
      return tr;
    }
    function cell(c, v) {
      var td = el("div", "dtable-cell " + (c.cls || "") + (c.format && c.format !== "text" ? " is-num" : ""));
      if (c.render) c.render(td, v); else td.textContent = c.format ? F.value(v, c.format) : (v == null ? "—" : v);
      return td;
    }
    line("dtable-head", function (c) { return el("div", "dtable-cell " + (c.cls || "") + (c.format && c.format !== "text" ? " is-num" : ""), c.label); });
    var out = rows.map(function (row) { return line("", function (c) { return cell(c, row[c.key]); }); });
    // Total: coluna sem valor fica vazia (o rótulo da 1ª coluna pode ocupar o espaço).
    if (total) line("dtable-total", function (c) {
      if (total[c.key] === undefined) return el("div", "dtable-cell");
      return cell({ key: c.key, format: c.format, cls: c.cls, render: c.renderTotal ? c.render : null }, total[c.key]);
    });
    return out; // linhas de dados, sem cabeçalho e total
  };

  DASH.ui = { Delta: Delta, KpiCard: KpiCard, Chart: Chart, Sparkline: Sparkline, Footer: Footer,
             BarList: BarList, StackBar: StackBar, Table: Table };
})(window.DASH);
