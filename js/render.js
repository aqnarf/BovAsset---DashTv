/*
 * RENDERIZAÇÃO
 * Liga o modelo de dados (js/csv.js, mesmo formato de DASH.sampleData) aos componentes
 * de js/ui.js. Os componentes são criados uma vez e depois só atualizados, para a TV
 * rodar 24 h sem acumular memória. A aparência inteira vem do CSS.
 *
 * Bloco ausente na planilha: o painel mostra o exemplo daquele bloco com a etiqueta
 * "exemplo", em vez de deixar um buraco na tela (útil enquanto a planilha é montada).
 */
window.DASH = window.DASH || {};

DASH.render = (function () {
  const f = DASH.format;
  const cfg = DASH.config || {};
  const $ = function (slot) { return document.querySelector("[data-slot=" + slot + "]"); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  // Usa o bloco da planilha; se vier vazio, o do exemplo (marcado no painel).
  let usingSample = false;
  function pick(data, key, blockEl) {
    let v = data[key];
    const empty = !v || (Array.isArray(v) ? !v.length : !Object.keys(v).length);
    const fallback = empty && data !== DASH.sampleData;
    if (fallback) v = DASH.sampleData[key];
    if (blockEl) blockEl.classList.toggle("is-sample", !!fallback && !usingSample);
    return v;
  }
  function block(name) { return document.querySelector("[data-block=" + name + "]"); }

  // ---------- Badge "atualizado" ----------
  // Cada item tem uma chave (ex.: "kpi:capital_ativo") e uma impressão do que mostra.
  // Se a impressão mudar entre duas leituras da planilha, o item ganha a badge "atualizado"
  // e a tela dele entra na fila da rotação (js/rotation.js), na ordem em que a mudança surgiu.
  // A badge só sai depois que a tela do item ficou visível por cfg.updatedSeenMs e foi trocada.
  // A 1ª leitura e a troca exemplo <-> planilha não marcam.
  const seen = {};      // chave -> impressão da última leitura
  const pending = {};   // chave -> true enquanto a badge não foi vista
  const shownAt = {};   // chave -> quando a tela do item ficou visível com a badge
  let changedScreens = []; // telas com mudança nesta leitura, na ordem da tela
  let tracking = false; // só compara depois da 1ª leitura da mesma fonte
  let source = null;

  function screenOf(node) {
    const sc = node && node.closest(".screen");
    return sc ? sc.getAttribute("data-screen") : null;
  }

  function mark(node, key, value, target) {
    if (!node) return;
    const fp = JSON.stringify(value);
    if (tracking && key in seen && seen[key] !== fp) {
      pending[key] = true;
      delete shownAt[key];
      const sc = screenOf(node);
      if (sc && changedScreens.indexOf(sc) < 0) changedScreens.push(sc);
    }
    seen[key] = fp;
    node.setAttribute("data-upd", key);
    showBadge(node, !!pending[key], target);
    if (pending[key] && node.closest(".screen.is-active") && !shownAt[key]) shownAt[key] = Date.now();
  }

  function showBadge(node, on, target) {
    let b = node.querySelector(".upd-badge");
    if (on && !b) {
      b = document.createElement("span");
      b.className = "upd-badge";
      b.textContent = "atualizado";
      (target || node).appendChild(b);
    } else if (!on && b) {
      b.parentNode.removeChild(b);
    }
    node.classList.toggle("is-updated", on);
  }

  // Chamado pela rotação a cada troca de tela.
  function onScreenChange(entering, leaving) {
    const now = Date.now();
    const minSeen = cfg.updatedSeenMs || 5000;
    if (leaving) {
      Array.prototype.forEach.call(leaving.querySelectorAll(".is-updated[data-upd]"), function (n) {
        const k = n.getAttribute("data-upd");
        if (shownAt[k] && now - shownAt[k] >= minSeen) {
          delete pending[k]; delete shownAt[k];
          showBadge(n, false);
        }
      });
    }
    if (entering) {
      Array.prototype.forEach.call(entering.querySelectorAll(".is-updated[data-upd]"), function (n) {
        const k = n.getAttribute("data-upd");
        if (!shownAt[k]) shownAt[k] = now;
      });
    }
  }

  // Telas que ainda têm badge (para a rotação não perder nenhuma)
  function screensWithBadges() {
    const out = [];
    Array.prototype.forEach.call(document.querySelectorAll(".is-updated[data-upd]"), function (n) {
      const sc = screenOf(n);
      if (sc && out.indexOf(sc) < 0) out.push(sc);
    });
    return out;
  }

  // ---------- Tela 1: KPIs ----------
  let kpiCards = [], kpiKey = "";
  function kpis(list, series) {
    const el = $("kpis");
    if (!el || !list) return;
    const key = list.map(function (k) { return k.id; }).join("|");
    if (key !== kpiKey) {
      while (el.firstChild) el.removeChild(el.firstChild);
      kpiCards = list.map(function (k, i) {
        const card = new DASH.ui.KpiCard(null, { hero: i === 0 && list.length > 1 });
        el.appendChild(card.root);
        return card;
      });
      el.classList.toggle("kpi-grid--hero", list.length > 1);
      el.style.setProperty("--kpi-rows", Math.max(list.length - 1, 1));
      kpiKey = key;
    }
    list.forEach(function (k, i) {
      // Série com o mesmo id do KPI vira a mini tendência do card principal.
      const s = series && series[k.id];
      kpiCards[i].update({
        id: k.id, label: k.label, value: k.value, format: k.format, delta: k.delta,
        invert: (cfg.invertDelta || []).indexOf(k.id) >= 0,
        deltaContext: k.delta == null ? "" : (k.deltaContext || cfg.deltaContext || ""),
        hint: k.hint,
        spark: i === 0 && s ? s.points.map(function (p) { return p.value; }) : null
      });
      kpiCards[i].root.setAttribute("data-field", "kpi · " + k.id + " · ordem " + (i + 1));
      mark(kpiCards[i].root, "kpi:" + k.id, [k.label, k.value, k.delta, k.hint], kpiCards[i].label);
    });
  }

  let indCards = [], indKey = "";
  function indicadores(list) {
    const el = $("indicadores");
    if (!el || !list) return;
    el.hidden = !list.length;
    const key = list.map(function (k) { return k.id; }).join("|");
    if (key !== indKey) {
      while (el.firstChild) el.removeChild(el.firstChild);
      indCards = list.map(function () {
        const c = new DASH.ui.KpiCard(null, {});
        c.root.classList.add("kpi-card--compact");
        el.appendChild(c.root);
        return c;
      });
      el.style.setProperty("--ind-cols", Math.max(list.length, 1));
      indKey = key;
    }
    list.forEach(function (k, i) {
      indCards[i].update({ id: k.id, label: k.label, value: k.value, format: k.format, delta: null, hint: k.hint });
      indCards[i].root.setAttribute("data-field", "indicador · " + k.id + " · ordem " + (i + 1));
      mark(indCards[i].root, "indicador:" + k.id, [k.label, k.value, k.hint], indCards[i].label);
    });
  }

  // ---------- Tela 2: séries ----------
  // slot -> id da série na planilha e como desenhar
  const SERIES = [
    { slot: "serie-capital",      id: "capital_ativo", type: "line" },
    { slot: "serie-investidores", id: "investidores",  type: "line" },
    { slot: "serie-rendimentos",  id: "rendimentos",   type: "bar", yAxis: false }
  ];
  const charts = {};

  // "▲ +181,7% em 12 meses": a leitura que importa, sem precisar comparar pontos.
  function growthText(points) {
    if (!points || points.length < 2 || !points[0].value) return "";
    const g = points[points.length - 1].value / points[0].value - 1;
    return (g >= 0 ? "▲ " : "▼ ") + f.delta(g) + " em " + points.length + " meses";
  }

  function seriesAll(data) {
    const all = data.series || {};
    SERIES.forEach(function (c) {
      const el = $(c.slot);
      if (!el) return;
      let s = all[c.id];
      const fb = !s && data !== DASH.sampleData;
      if (!s) s = DASH.sampleData.series[c.id];
      const b = block(c.slot);
      if (b) {
        b.classList.toggle("is-sample", fb && !usingSample);
        b.setAttribute("data-field", "serie · " + c.id);
      }
      if (!s) return;
      if (!charts[c.slot]) charts[c.slot] = new DASH.ui.Chart(el);
      const unit = s.format === "currency" ? "R$" : "";
      charts[c.slot].update(s.points, {
        type: c.type, format: s.format, reference: c.reference || null, yAxis: c.yAxis !== false,
        title: s.label + (unit ? " · " + unit : ""),
        subtitle: c.type === "line" ? growthText(s.points) : (s.points.length + " meses")
      });
      mark(b, "serie:" + c.id, s.points);
    });
  }

  // ---------- Tela 3: portfólio ----------
  let prodTable = null, companyBar = null;
  function portfolio(list) {
    const el = $("produtos"), el2 = $("empresas");
    if (!el || !el2) return;
    if (!prodTable) {
      prodTable = new DASH.ui.Table(el, [
        { key: "code", label: "Modelo", cls: "is-strong" },
        { key: "company", label: "Empresa", cls: "is-muted" },
        { key: "share", label: "", cls: "is-bar", render: function (td, v) {
          const t = document.createElement("div"); t.className = "mini-track";
          const b = document.createElement("div"); b.className = "mini-fill"; b.style.width = (v * 100) + "%";
          t.appendChild(b); td.appendChild(t);
        } },
        { key: "value", label: "Capital ativo", format: "currency", cls: "is-focus" }
      ]);
      companyBar = new DASH.ui.StackBar(el2);
    }
    const total = list.reduce(function (a, p) { return a + p.value; }, 0);
    const max = Math.max.apply(null, list.map(function (p) { return p.value; }).concat([1]));
    const prodRows = prodTable.update(list.map(function (p) {
      return { code: p.code, company: p.company, value: p.value, share: p.value / max };
    }), { code: "Consolidado", value: total });
    list.forEach(function (p, i) { mark(prodRows[i], "produto:" + p.code, [p.company, p.value], prodRows[i].children[2]); });

    // Capital por empresa = soma dos modelos de cada empresa (maior primeiro).
    const byCo = {}, order = [];
    list.forEach(function (p) {
      if (!(p.company in byCo)) { byCo[p.company] = 0; order.push(p.company); }
      byCo[p.company] += p.value;
    });
    order.sort(function (a, b) { return byCo[b] - byCo[a]; });
    const coItems = companyBar.update(order.map(function (c) { return { label: c, value: byCo[c] }; }), { format: "currency" });
    order.forEach(function (c, i) { mark(coItems[i], "empresa:" + c, byCo[c], coItems[i].firstChild); });

    const sub = $("portfolio-sub");
    if (sub) sub.textContent = list.length + " modelos · " + order.length + " empresas · " + f.currency(total);
  }

  // ---------- Tela 4: assessoria ----------
  let advTable = null;
  function initials(name) {
    return String(name || "").split(/\s+/).filter(Boolean).slice(0, 2)
      .map(function (w) { return w.charAt(0).toUpperCase(); }).join("");
  }
  function assessores(list) {
    const el = $("assessores");
    if (!el) return;
    if (!advTable) {
      advTable = new DASH.ui.Table(el, [
        { key: "name", label: "Assessor", cls: "is-strong is-name", render: function (td, v) {
          td.innerHTML = '<span class="avatar">' + esc(initials(v)) + "</span>" + esc(v);
        } },
        { key: "clientes", label: "Clientes", format: "number" },
        { key: "mes", label: "Mês", format: "currency", cls: "is-focus" },
        { key: "ano", label: "Ano", format: "currency" },
        { key: "historico", label: "Histórico", format: "currency", cls: "is-muted" }
      ]);
    }
    const sum = function (k) { return list.reduce(function (a, r) { return a + (r[k] || 0); }, 0); };
    const advRows = advTable.update(list, { name: "Consolidado", clientes: sum("clientes"), mes: sum("mes"), ano: sum("ano"), historico: sum("historico") });
    list.forEach(function (a, i) { mark(advRows[i], "assessor:" + a.id, [a.name, a.clientes, a.mes, a.ano, a.historico], advRows[i].firstChild); });
  }

  // ---------- Tela 5: base de investidores ----------
  let regionList = null, profileChart = null;
  function investidores(presenca, regioes, perfil) {
    const st = $("presenca");
    if (st) {
      st.innerHTML = presenca.map(function (p) {
        return '<div class="stat" data-field="presenca · ' + esc(p.id) + '">' +
          '<div class="stat-value">' + esc(f.value(p.value, p.format)) +
          (p.detail ? '<span class="stat-detail"> ' + esc(p.detail) + "</span>" : "") + "</div>" +
          '<div class="stat-label">' + esc(p.label) + "</div></div>";
      }).join("");
      Array.prototype.forEach.call(st.children, function (n, i) {
        const p = presenca[i];
        mark(n, "presenca:" + p.id, [p.label, p.value, p.detail]);
      });
    }
    const r = $("regioes");
    if (r) {
      if (!regionList) regionList = new DASH.ui.BarList(r);
      const rows = regionList.update(regioes.map(function (x) { return { label: x.label, value: x.value }; }), { format: "percent" });
      regioes.forEach(function (x, i) { mark(rows[i], "regiao:" + x.id, [x.label, x.value], rows[i].children[1]); });
    }
    const p = $("perfil");
    if (p) {
      if (!profileChart) profileChart = new DASH.ui.Chart(p);
      profileChart.update(perfil.map(function (x) { return { label: x.label, value: x.value }; }),
        { type: "bar", format: "percent", highlight: "max", yAxis: false,
          subtitle: "Participação dos investidores por faixa de aplicação" });
      mark(block("perfil"), "perfil", perfil.map(function (x) { return [x.label, x.value]; }));
    }
  }

  // ---------- Rodapé ----------
  let footer = null;
  function status(s) {
    const el = document.querySelector(".footer");
    if (!el) return;
    if (!footer) footer = new DASH.ui.Footer(el);
    usingSample = !!(s && s.sample);
    document.body.classList.toggle("is-sample-data", usingSample);
    const at = s && s.lastSuccessAt;
    const stale = !s || !s.ok || !at || (Date.now() - at.getTime() > (cfg.staleAfterMs || Infinity));
    footer.setUpdated(at, { stale: at ? stale : false, offline: s && !s.ok });
    if (s && s.sample) {
      footer.updated.className = "footer-updated is-stale";
      footer.updated.textContent = s.loading ? "Carregando dados…" : "⚠ Sem conexão com a planilha";
      if (s.loading) footer.updated.className = "footer-updated";
    }
    if ((DASH.mode === "institucional" || DASH.mode === "assessores") && DASH.renderInstitucional) DASH.renderInstitucional.status(s, stale);
    footer.setSource(s && s.simulated ? "Simulação de atualização (?simular=1)" : s && s.sample ? "Dados de exemplo" : "");
  }

  function all(data) {
    usingSample = data === DASH.sampleData;
    // Comparação só vale dentro da mesma fonte (planilha x exemplo): a 1ª leitura de cada uma só registra.
    const src = usingSample || data.simulated ? "sample" : "sheet";
    tracking = src === source;
    source = src;
    changedScreens = [];
    if (DASH.mode === "institucional" && DASH.renderInstitucional) {
      DASH.renderInstitucional.all(data, { $: $, mark: mark, pick: pick, block: block, esc: esc });
      if (changedScreens.length && DASH.rotation && DASH.rotation.enqueue) DASH.rotation.enqueue(changedScreens);
      return;
    }
    if (DASH.mode === "assessores" && DASH.renderAssessores) {
      // Mesmo topo, rodapé e espera da 1ª leitura da versão institucional; o conteúdo é o dos assessores.
      const helpers = { $: $, mark: mark, pick: pick, block: block, esc: esc, initials: initials };
      DASH.renderInstitucional.all(data, helpers, function (d) { DASH.renderAssessores.all(d, helpers); });
      if (changedScreens.length && DASH.rotation && DASH.rotation.enqueue) DASH.rotation.enqueue(changedScreens);
      return;
    }
    kpis(pick(data, "kpis", block("kpis")), data.series && Object.keys(data.series).length ? data.series : DASH.sampleData.series);
    indicadores(pick(data, "indicadores", $("indicadores")));
    seriesAll(data);
    portfolio(pick(data, "produtos", block("produtos")));
    pick(data, "produtos", block("empresas"));
    assessores(pick(data, "assessores", block("assessores")));
    investidores(pick(data, "presenca", block("presenca")), pick(data, "regioes", block("regioes")), pick(data, "perfil", block("perfil")));
    if (changedScreens.length && DASH.rotation && DASH.rotation.enqueue) DASH.rotation.enqueue(changedScreens);
  }

  // Redesenha os gráficos se o tamanho do palco mudar, e ao entrar numa tela
  // (tela oculta tem tamanho 0 na primeira vez; ver rotation.js).
  function redraw() {
    Object.keys(charts).forEach(function (k) { charts[k].render(); });
    if (profileChart) profileChart.render();
  }
  window.addEventListener("resize", redraw);

  return { all: all, kpis: kpis, status: status, redraw: redraw,
           onScreenChange: onScreenChange, screensWithBadges: screensWithBadges };
})();
