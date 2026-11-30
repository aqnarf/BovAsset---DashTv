/*
 * EXTENSÕES DE FORMATAÇÃO usadas pelos componentes.
 * Estende DASH.format (js/format.js) sem mudar a API existente.
 */
(function (DASH) {
  var F = DASH.format;
  var LOCALE = (DASH.config && DASH.config.locale) || "pt-BR";
  function num(v, d) { return v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d }); }

  // Compacto para eixos e rótulos: 1,3 mi / 820 mil / 482
  F.compact = function (v) {
    var a = Math.abs(v);
    if (a >= 1e9) return num(v / 1e9, Math.abs(v / 1e9) < 100 ? 1 : 0) + " bi";
    if (a >= 1e6) return num(v / 1e6, Math.abs(v / 1e6) < 100 ? 1 : 0) + " mi";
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
    return date.toLocaleDateString(LOCALE, { day: "2-digit", month: "2-digit" });
  };

  // value() tolerante: "—" para vazio/NaN e suporte a formato "text" da planilha
  var baseValue = F.value;
  F.value = function (v, format) {
    if (format === "text") return v == null ? "—" : String(v);
    if (v === null || v === undefined || isNaN(v)) return "—";
    return baseValue(v, format);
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
    this.value.textContent = F.value(d.value, d.format);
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
   *         title, subtitle }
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

    var padL = cssPx(this.root, "--chart-pad-left", 112);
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
      grid.appendChild(svg("line", { x1: x0, x2: x1, y1: yy, y2: yy }, t === 0 || t === dom.min ? "chart-baseline" : "chart-gridline"));
      var lab = svg("text", { x: x0 - 16, y: yy, "text-anchor": "end", "dominant-baseline": "middle" }, "chart-axis-label");
      lab.textContent = F.axis(t, o.format);
      grid.appendChild(lab);
    });
    s.appendChild(grid);

    // Eixo X
    var xa = svg("g", {}, "chart-x");
    data.forEach(function (d, i) {
      var t = svg("text", { x: xc(i), y: H - 8, "text-anchor": "middle" },
        "chart-axis-label" + (i === data.length - 1 ? " is-current" : ""));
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
        marks.appendChild(svg("path", { d: p }, "chart-bar" + (i === last ? " is-current" : "")));
        var t = svg("text", { x: xc(i), y: top - 14, "text-anchor": "middle" },
          "chart-value-label" + (i === last ? " is-current" : ""));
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

  DASH.ui = { Delta: Delta, KpiCard: KpiCard, Chart: Chart, Sparkline: Sparkline, Footer: Footer };
})(window.DASH);
