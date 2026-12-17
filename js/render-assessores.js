/*
 * RENDERIZAÇÃO DA VERSÃO DOS ASSESSORES (?modo=assessores)
 * Uma tela só, com quatro blocos: meta do mês da equipe, ranking, ofertas abertas e agenda/avisos.
 * Chamado por DASH.render.all, que cuida da badge "atualizado".
 * Aparência só no CSS (css/screens-assessores.css). Todo texto é de uma linha (corta com "…"),
 * para nada vazar dos blocos.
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

  function money(v) { return "R$ " + DASH.renderInstitucional.moneyNum(v); }

  // ---------- Meta do mês da equipe (linha 1) ----------
  function goal(list) {
    const meta = list.reduce(function (a, r) { return a + r.meta; }, 0);
    const mes = list.reduce(function (a, r) { return a + r.mes; }, 0);
    const bd = businessDays();
    const done = meta ? mes / meta : 0;
    const pace = bd.total ? bd.elapsed / bd.total : 0;    // onde a equipe "deveria" estar hoje
    const gap = mes - meta * pace;                        // + à frente do ritmo, − atrás
    const falta = Math.max(0, meta - mes);
    const perDay = bd.remaining ? falta / bd.remaining : falta;
    const hit = meta > 0 && mes >= meta;

    h.$("goal-title").textContent = "Meta de " + MESES_LONGOS[f.brasilia().getUTCMonth()] + " · captado pela equipe (" +
      list.length + " assessores)";
    DASH.renderInstitucional.countBig(h.$("goal-value"), "goal", mes);
    h.$("goal-of").textContent = "de " + money(meta) + " · " + pct(done) + " da meta";

    const tag = h.$("goal-status");
    tag.className = "inst-tag " + (hit ? "is-up" : gap >= 0 ? "is-up" : "is-down");
    tag.innerHTML = '<span class="inst-tag-icon">' + (hit ? "✓" : gap >= 0 ? "▲" : "▼") + "</span>" +
      '<span class="inst-tag-text">' + (hit ? "Meta batida" : h.esc(money(Math.abs(gap))) + (gap >= 0 ? " à frente do ritmo" : " atrás do ritmo")) + "</span>";
    tag.hidden = !meta;

    h.$("goal-track").innerHTML = '<div class="goal-fill' + (hit ? " is-hit" : "") + '" style="width:' + Math.min(1, done) * 100 + '%"></div>' +
      (hit ? "" : '<div class="goal-pace" style="left:' + pace * 100 + '%"><span class="goal-pace-label">ritmo de hoje</span></div>');

    const stats = [
      hit ? ["Acima da meta", money(mes - meta)] : ["Falta para a meta", money(falta)],
      hit ? null : ["Ritmo necessário por dia útil", money(perDay)],
      ["Dias úteis restantes", bd.remaining + " de " + bd.total]
    ].filter(Boolean);
    h.$("goal-stats").innerHTML = stats.map(function (r) {
      return '<div class="inst-row"><span class="inst-row-label">' + h.esc(r[0]) + '</span><span class="inst-row-value">' + h.esc(r[1]) + "</span></div>";
    }).join("");
    h.mark(h.block("goal"), "meta:equipe", [meta, mes], h.$("goal-title"));
  }

  // ---------- Ranking (linha 2, esquerda) ----------
  function ranking(list) {
    const el = h.$("ranking");
    if (!el) return;
    const sorted = list.slice().sort(function (a, b) { return b.mes - a.mes; }).slice(0, cfg.maxRanking || 6);
    el.innerHTML = '<div class="rank-row is-head"><span>#</span><span>Assessor</span><span class="is-num">Captação</span><span>% da meta</span></div>' +
      sorted.map(function (r, i) {
        const d = r.meta ? r.mes / r.meta : null;
        return '<div class="rank-row' + (i < 3 ? " is-podium" : "") + '">' +
          '<span class="rank-pos">' + (i + 1) + "º</span>" +
          '<span class="rank-name">' + DASH.photos.html(r.name, r.foto, "rank-avatar", i) + '<span class="rank-name-text">' + h.esc(r.name) + "</span></span>" +
          '<span class="rank-value is-num">' + h.esc(money(r.mes)) + "</span>" +
          '<span class="rank-progress">' + (d == null ? "—" :
            '<span class="inst-bar-track"><span class="inst-bar-fill' + (d >= 1 ? " is-hit" : "") + '" style="width:' + Math.min(1, d) * 100 + '%"></span></span>' +
            '<span class="rank-pct">' + pct(d) + "</span>") + "</span></div>";
      }).join("");
    Array.prototype.forEach.call(el.querySelectorAll(".rank-row:not(.is-head)"), function (row, i) {
      const r = sorted[i];
      h.mark(row, "ranking:" + r.id, [r.name, r.meta, r.mes], row.querySelector(".rank-name"));
    });
  }

  // ---------- Ofertas abertas (linha 2, direita) ----------
  function offers(list) {
    const el = h.$("ofertas");
    if (!el) return;
    const urgent = cfg.offerUrgentDays || 7;
    const open = list.map(function (o) { return { o: o, days: daysUntil(o.prazo) }; })
      .filter(function (x) { return x.days === null || x.days >= 0; })
      .sort(function (a, b) { return (a.days === null ? 1e9 : a.days) - (b.days === null ? 1e9 : b.days); })
      .slice(0, cfg.maxOffers || 3);
    el.innerHTML = open.map(function (x) {
      const o = x.o, share = o.limite ? o.captado / o.limite : 0;
      const when = x.days === null ? "" : x.days === 0 ? "encerra hoje" :
        x.days === 1 ? "encerra amanhã" : "encerra em " + x.days + " dias";
      const isUrgent = x.days !== null && x.days <= urgent;
      return '<div class="offer' + (isUrgent ? " is-urgent" : "") + '">' +
        '<span class="offer-name">' + h.esc(o.name) + (o.company ? '<span class="offer-company">' + h.esc(o.company) + "</span>" : "") + "</span>" +
        '<span class="inst-bar-track offer-track"><span class="inst-bar-fill" style="width:' + Math.min(1, share) * 100 + '%"></span></span>' +
        '<span class="offer-pct">' + (o.limite ? pct(share) : "") + "</span>" +
        '<div class="offer-foot">' + h.esc(money(o.captado)) + (o.limite ? " de " + h.esc(money(o.limite)) : "") +
        (when ? ' · <span class="offer-when">' + h.esc(when) + "</span>" : "") + "</div>" +
        "</div>";
    }).join("") || '<div class="empty-note">Nenhuma oferta aberta no momento</div>';
    Array.prototype.forEach.call(el.querySelectorAll(".offer"), function (n, i) {
      const o = open[i].o;
      h.mark(n, "oferta:" + o.id, [o.name, o.captado, o.limite, o.prazo], n.querySelector(".offer-name"));
    });
  }

  // ---------- Agenda e avisos ----------
  function notices(list) {
    const el = h.$("avisos");
    if (!el) return;
    const items = list.map(function (a) { return { a: a, days: daysUntil(a.date) }; })
      .filter(function (x) { return x.days === null || x.days >= 0; })
      .sort(function (a, b) { return (a.days === null ? -1 : a.days) - (b.days === null ? -1 : b.days); })
      .slice(0, cfg.maxNotices || 4);
    el.innerHTML = items.map(function (x) {
      const a = x.a, m = /^(\d{4})-(\d{2})-(\d{2})/.exec(a.date || "");
      let date = '<div class="notice-date is-pinned"><span class="notice-day">!</span><span class="notice-month">aviso</span></div>';
      if (m) {
        const wd = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
        date = '<div class="notice-date"><span class="notice-day">' + (x.days === 0 ? "Hoje" : +m[3]) + '</span><span class="notice-month">' +
          (x.days === 0 ? DIAS[wd] : MESES[+m[2] - 1] + " · " + DIAS[wd]) + "</span></div>";
      }
      return '<div class="notice' + (x.days === 0 ? " is-today" : "") + '">' + date +
        '<div class="notice-body"><div class="notice-title">' + h.esc(a.title) + "</div>" +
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
    offers(h.pick(data, "ofertas", h.block("ofertas")));
    notices(h.pick(data, "avisos", h.block("avisos")));
  }

  return { all: all, businessDays: businessDays, daysUntil: daysUntil };
})();
