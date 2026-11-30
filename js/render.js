/*
 * RENDERIZAÇÃO
 * Liga os dados (formato de sample-data.js / csv.js) aos componentes de js/ui.js.
 * Os componentes são criados uma vez e depois só atualizados: nada de recriar o DOM
 * a cada refresh, para a TV rodar 24 h sem acumular memória.
 * A aparência inteira vem do CSS (tokens.css + base.css + components.css).
 */
window.DASH = window.DASH || {};

DASH.render = (function () {
  const f = DASH.format;
  const cfg = DASH.config || {};

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function deltaClass(d) {
    if (d > 0) return "is-up";
    if (d < 0) return "is-down";
    return "is-flat";
  }

  // ---------- KPIs ----------
  // O primeiro KPI da lista (menor "ordem" na planilha) vira o número principal da tela.
  let kpiCards = [];
  let kpiKey = "";

  function kpis(list) {
    const el = document.querySelector("[data-slot=kpis]");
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
      kpiCards[i].update({
        id: k.id,
        label: k.label,
        value: k.value,
        format: k.format,
        delta: k.delta,
        invert: (cfg.invertDelta || []).indexOf(k.id) >= 0,
        deltaContext: k.deltaContext || cfg.deltaContext || "",
        hint: k.hint,
        spark: k.spark
      });
      kpiCards[i].root.setAttribute("data-field", "kpi · " + k.id + " · ordem " + (i + 1));
    });
  }

  // ---------- Gráfico mensal ----------
  let monthlyChart = null;

  function monthly(list, id) {
    const el = document.querySelector("[data-slot=monthly]");
    if (!el || !list) return;
    if (!monthlyChart) {
      el.className = "";               // remove o placeholder .bars
      monthlyChart = new DASH.ui.Chart(el);
    }
    const card = el.closest(".chart-card");
    if (card) card.setAttribute("data-field", "serie · " + (id || "captacao_mensal"));
    monthlyChart.update(list, {
      type: cfg.monthlyChartType || "bar",
      format: "currency",
      reference: "average"
    });
  }

  // ---------- Ranking ----------
  function ranking(list, id) {
    const el = document.querySelector("[data-slot=ranking]");
    if (!el || !list) return;
    el.innerHTML = list.map(function (r, i) {
      return (
        '<li class="rank-item" data-field="ranking · ' + esc(id || "ativos") + ' · ordem ' + (i + 1) + '">' +
          '<span class="rank-pos">' + (i + 1) + "º</span>" +
          '<span class="rank-name">' + esc(r.name) + "</span>" +
          '<span class="rank-value">' + f.signedPercent(r.value) + "</span>" +
          '<span class="delta ' + deltaClass(r.value) + '"></span>' +
        "</li>"
      );
    }).join("");
  }

  // ---------- Rodapé ----------
  // status: { ok, lastSuccessAt } vindo de js/data.js
  let footer = null;

  function status(s) {
    const el = document.querySelector(".footer");
    if (!el) return;
    if (!footer) footer = new DASH.ui.Footer(el);
    const at = s && s.lastSuccessAt;
    const stale = !s || !s.ok || !at || (Date.now() - at.getTime() > (cfg.staleAfterMs || Infinity));
    footer.setUpdated(at, { stale: at ? stale : false, offline: s && !s.ok });
    if (s && s.sample) {
      footer.updated.className = "footer-updated is-stale";
      footer.updated.textContent = s.loading ? "Carregando dados…" : "⚠ Sem conexão com a planilha";
      if (s.loading) footer.updated.className = "footer-updated";
    }
    footer.setSource(s && s.sample ? "Dados de exemplo" : "");
  }

  function all(data) {
    kpis(data.kpis);
    monthly(data.monthly, data.monthlyId);
    ranking(data.ranking, data.rankingId);
  }

  // Redesenha o gráfico se o tamanho do palco mudar (o SVG é medido em px do canvas).
  window.addEventListener("resize", function () { if (monthlyChart) monthlyChart.render(); });

  return { all: all, kpis: kpis, monthly: monthly, ranking: ranking, status: status };
})();
