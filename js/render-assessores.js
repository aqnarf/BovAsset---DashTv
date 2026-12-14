/*
 * RENDERIZAÇÃO DA VERSÃO DOS ASSESSORES (?modo=assessores)
 * Telas: meta do mês, ranking, funil comercial, ofertas abertas, agenda e avisos.
 * Chamado por DASH.render.all, que cuida da badge "atualizado" e da fila da rotação.
 * Aparência só no CSS (css/screens-assessores.css).
 */
window.DASH = window.DASH || {};

DASH.renderAssessores = (function () {
  const f = DASH.format;
  const cfg = DASH.config;
  let h = null; // helpers de render.js: $, mark, pick, block, esc, initials

  // ---------- Dias úteis do mês (seg a sex, horário de Brasília; feriados não contam) ----------
  function businessDays() {
    const b = f.brasilia();
    const y = b.getUTCFullYear(), m = b.getUTCMonth(), today = b.getUTCDate();
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    let total = 0, elapsed = 0;
    for (let d = 1; d <= last; d++) {
      const wd = new Date(Date.UTC(y, m, d)).getUTCDay();
      if (wd === 0 || wd === 6) continue;
      total++;
      if (d < today) elapsed++;
    }
    return { total: total, elapsed: elapsed, remaining: total - elapsed };
  }

  // Dias entre hoje (Brasília) e "AAAA-MM-DD"
  function daysUntil(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
    if (!m) return null;
    const b = f.brasilia();
    const today = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
    return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - today) / 864e5);
  }

  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
    "setembro", "outubro", "novembro", "dezembro"];

  function pct(v) { return f.number(v * 100, 0) + "%"; }

  // ---------- Tela 1: meta do mês ----------
  function goal(list) {
    const el = h.$("goal"), side = h.$("goal-side");
    if (!el || !side) return;
    const meta = list.reduce(function (a, r) { return a + r.meta; }, 0);
    const mes = list.reduce(function (a, r) { return a + r.mes; }, 0);
    const bd = businessDays();
    const done = meta ? mes / meta : 0;
    const pace = bd.total ? bd.elapsed / bd.total : 0;    // onde a equipe "deveria" estar hoje
    const gap = mes - meta * pace;                        // + à frente do ritmo, − atrás
    const falta = Math.max(0, meta - mes);
    const perDay = bd.remaining ? falta / bd.remaining : falta;
    const hit = meta > 0 && mes >= meta;

    el.innerHTML =
      '<div class="goal-label">Captado no mês pela equipe</div>' +
      '<div class="goal-value">' + h.esc(f.currency(mes)) + "</div>" +
      '<div class="goal-of">de ' + h.esc(f.currency(meta)) + ' de meta · <strong>' + pct(done) + " da meta</strong></div>" +
      '<div class="goal-track"><div class="goal-fill' + (hit ? " is-hit" : "") + '" style="width:' + Math.min(1, done) * 100 + '%"></div>' +
      (hit ? "" : '<div class="goal-pace" style="left:' + pace * 100 + '%"><span>Ritmo esperado hoje · ' + pct(pace) + "</span></div>") + "</div>" +
      '<div class="goal-status ' + (hit ? "is-hit" : gap >= 0 ? "is-ahead" : "is-behind") + '">' +
      (hit ? "✓ Meta batida · " + h.esc(f.currency(mes - meta)) + " acima"
        : gap >= 0 ? "▲ " + h.esc(f.currency(gap)) + " à frente do ritmo"
          : "▼ " + h.esc(f.currency(-gap)) + " atrás do ritmo") + "</div>";

    const stats = hit ? [
      { label: "Acima da meta", value: f.currency(mes - meta), hint: "Cada real a mais entra no resultado do mês" },
      { label: "Dias úteis restantes", value: String(bd.remaining), hint: "de " + bd.total + " no mês" }
    ] : [
      { label: "Falta para a meta", value: f.currency(falta), hint: pct(1 - done) + " da meta da equipe" },
      { label: "Ritmo necessário", value: f.currency(perDay), hint: "por dia útil até o fim do mês", focus: true },
      { label: "Dias úteis restantes", value: String(bd.remaining), hint: "de " + bd.total + " no mês (sem feriados)" }
    ];
    side.innerHTML = stats.map(function (s) {
      return '<div class="goal-stat' + (s.focus ? " is-focus" : "") + '"><div class="goal-stat-label">' + h.esc(s.label) +
        '</div><div class="goal-stat-value">' + h.esc(s.value) + '</div><div class="goal-stat-hint">' + h.esc(s.hint) + "</div></div>";
    }).join("");

    const sub = h.$("goal-sub");
    if (sub) sub.textContent = MESES_LONGOS[f.brasilia().getUTCMonth()] + " · " + list.length + " assessores";
    h.mark(h.block("goal"), "meta:equipe", [meta, mes]);
  }

  // ---------- Tela 2: ranking ----------
  let rankTable = null;
  function ranking(list) {
    const el = h.$("ranking");
    if (!el) return;
    if (!rankTable) {
      rankTable = new DASH.ui.Table(el, [
        { key: "pos", label: "#", cls: "is-pos" },
        { key: "name", label: "Assessor", cls: "is-strong is-name", render: function (td, v) {
          td.innerHTML = '<span class="avatar">' + h.esc(h.initials(v)) + "</span>" + h.esc(v);
        } },
        { key: "mes", label: "Captação no mês", format: "currency", cls: "is-focus" },
        { key: "meta", label: "Meta", format: "currency", cls: "is-muted" },
        { key: "done", label: "% da meta", cls: "is-progress", renderTotal: true, render: function (td, v) {
          if (v == null) return;
          const t = document.createElement("div"); t.className = "mini-track";
          const b = document.createElement("div"); b.className = "mini-fill" + (v >= 1 ? " is-hit" : "");
          b.style.width = Math.min(1, v) * 100 + "%";
          t.appendChild(b); td.appendChild(t);
          const s = document.createElement("span"); s.className = "progress-value"; s.textContent = pct(v);
          td.appendChild(s);
        } },
        { key: "novos", label: "Novos clientes", format: "number" },
        { key: "reunioes", label: "Reuniões", format: "number" }
      ]);
    }
    const sorted = list.slice().sort(function (a, b) { return b.mes - a.mes; });
    const sum = function (k) { return list.reduce(function (a, r) { return a + (r[k] || 0); }, 0); };
    const rows = rankTable.update(sorted.map(function (r, i) {
      return { pos: (i + 1) + "º", name: r.name, mes: r.mes, meta: r.meta, done: r.meta ? r.mes / r.meta : null,
        novos: r.novos, reunioes: r.reunioes };
    }), { pos: "", name: "Equipe", mes: sum("mes"), meta: sum("meta"), done: sum("meta") ? sum("mes") / sum("meta") : null,
      novos: sum("novos"), reunioes: sum("reunioes") });
    sorted.forEach(function (r, i) {
      rows[i].classList.toggle("is-podium", i < 3);
      h.mark(rows[i], "ranking:" + r.id, [r.name, r.meta, r.mes, r.novos, r.reunioes], rows[i].children[1]);
    });
  }

  // ---------- Tela 3: funil ----------
  let funnelList = null;
  function funnel(list) {
    const el = h.$("funil"), side = h.$("funil-side");
    if (!el) return;
    if (!funnelList) funnelList = new DASH.ui.BarList(el);
    const rows = funnelList.update(list.map(function (s, i) {
      const prev = i ? list[i - 1].value : 0;
      return { label: s.label, value: s.value, sub: i && prev ? pct(s.value / prev) + " da etapa anterior" : "" };
    }), { format: "number" });
    list.forEach(function (s, i) { h.mark(rows[i], "funil:" + s.id, [s.label, s.value], rows[i].children[0]); });

    if (!side) return;
    let worst = -1, worstRate = 2;
    for (let i = 1; i < list.length; i++) {
      const r = list[i - 1].value ? list[i].value / list[i - 1].value : 1;
      if (r < worstRate) { worstRate = r; worst = i; }
    }
    const first = list[0], last = list[list.length - 1];
    const stats = [];
    if (first && last && list.length > 1 && first.value) {
      stats.push({ label: "Conversão total", value: pct(last.value / first.value),
        hint: "de " + first.label.toLowerCase() + " a " + last.label.toLowerCase() });
    }
    if (worst > 0) {
      stats.push({ label: "Maior perda", value: pct(1 - worstRate), focus: true,
        hint: list[worst - 1].label + " → " + list[worst].label });
    }
    side.innerHTML = stats.map(function (s) {
      return '<div class="goal-stat' + (s.focus ? " is-focus is-warn" : "") + '"><div class="goal-stat-label">' + h.esc(s.label) +
        '</div><div class="goal-stat-value">' + h.esc(s.value) + '</div><div class="goal-stat-hint">' + h.esc(s.hint) + "</div></div>";
    }).join("");
  }

  // ---------- Tela 4: ofertas abertas ----------
  function offers(list) {
    const el = h.$("ofertas");
    if (!el) return;
    const urgent = cfg.offerUrgentDays || 7;
    const open = list.map(function (o) { return { o: o, days: daysUntil(o.prazo) }; })
      .filter(function (x) { return x.days === null || x.days >= 0; })
      .sort(function (a, b) { return (a.days === null ? 1e9 : a.days) - (b.days === null ? 1e9 : b.days); })
      .slice(0, cfg.maxOffers || 6);
    el.style.setProperty("--offer-cols", open.length > 4 ? 3 : 2);
    el.innerHTML = open.map(function (x) {
      const o = x.o, share = o.limite ? o.captado / o.limite : 0;
      const when = x.days === null ? "Sem prazo definido" : x.days === 0 ? "Encerra hoje" :
        x.days === 1 ? "Encerra amanhã" : "Encerra em " + x.days + " dias";
      const isUrgent = x.days !== null && x.days <= urgent;
      return '<div class="offer' + (isUrgent ? " is-urgent" : "") + '">' +
        '<div class="offer-head"><div class="offer-name">' + h.esc(o.name) + "</div>" +
        '<div class="offer-when">' + h.esc(when) + "</div></div>" +
        (o.company ? '<div class="offer-company">' + h.esc(o.company) + "</div>" : "") +
        '<div class="offer-value">' + h.esc(f.currency(o.captado)) +
        (o.limite ? '<span class="offer-of"> de ' + h.esc(f.currency(o.limite)) + "</span>" : "") + "</div>" +
        (o.limite ? '<div class="mini-track offer-track"><div class="mini-fill" style="width:' + Math.min(1, share) * 100 + '%"></div></div>' +
          '<div class="offer-foot">' + pct(share) + " captado · " +
          (o.limite > o.captado ? "faltam " + h.esc(f.currency(o.limite - o.captado)) : "limite atingido") + "</div>" : "") +
        "</div>";
    }).join("") || '<div class="empty-note">Nenhuma oferta aberta no momento</div>';
    Array.prototype.forEach.call(el.querySelectorAll(".offer"), function (n, i) {
      const o = open[i].o;
      h.mark(n, "oferta:" + o.id, [o.name, o.captado, o.limite, o.prazo], n.querySelector(".offer-name"));
    });
    const sub = h.$("ofertas-sub");
    if (sub) {
      const soon = open.filter(function (x) { return x.days !== null && x.days <= urgent; }).length;
      sub.textContent = open.length + (open.length === 1 ? " oferta" : " ofertas") +
        (soon ? " · " + soon + " encerrando em até " + urgent + " dias" : "");
    }
  }

  // ---------- Tela 5: agenda e avisos ----------
  function notices(list) {
    const el = h.$("avisos");
    if (!el) return;
    const items = list.map(function (a) { return { a: a, days: daysUntil(a.date) }; })
      .filter(function (x) { return x.days === null || x.days >= 0; })
      .sort(function (a, b) { return (a.days === null ? -1 : a.days) - (b.days === null ? -1 : b.days); })
      .slice(0, cfg.maxNotices || 6);
    el.innerHTML = items.map(function (x) {
      const a = x.a, m = /^(\d{4})-(\d{2})-(\d{2})/.exec(a.date || "");
      let date = '<div class="notice-date is-pinned"><span class="notice-day">!</span><span class="notice-month">aviso</span></div>';
      if (m) {
        const wd = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
        date = '<div class="notice-date"><span class="notice-day">' + (+m[3]) + '</span><span class="notice-month">' +
          MESES[+m[2] - 1] + " · " + DIAS[wd] + "</span></div>";
      }
      const tag = x.days === 0 ? "Hoje" : x.days === 1 ? "Amanhã" : "";
      return '<div class="notice' + (x.days === 0 ? " is-today" : "") + '">' + date +
        '<div class="notice-body"><div class="notice-title">' + h.esc(a.title) +
        (tag ? '<span class="notice-tag">' + tag + "</span>" : "") + "</div>" +
        (a.detail ? '<div class="notice-detail">' + h.esc(a.detail) + "</div>" : "") + "</div></div>";
    }).join("") || '<div class="empty-note">Nenhum aviso ou compromisso pela frente</div>';
    Array.prototype.forEach.call(el.querySelectorAll(".notice"), function (n, i) {
      const a = items[i].a;
      h.mark(n, "aviso:" + a.id, [a.date, a.title, a.detail], n.querySelector(".notice-title"));
    });
  }

  function all(data, helpers) {
    h = helpers;
    const rank = h.pick(data, "ranking", h.block("ranking"));
    h.pick(data, "ranking", h.block("goal"));
    goal(rank);
    ranking(rank);
    funnel(h.pick(data, "funil", h.block("funil")));
    offers(h.pick(data, "ofertas", h.block("ofertas")));
    notices(h.pick(data, "avisos", h.block("avisos")));
  }

  return { all: all, businessDays: businessDays, daysUntil: daysUntil };
})();
