/*
 * FORMATAÇÃO DE NÚMEROS E HORAS (pt-BR)
 */
window.DASH = window.DASH || {};

DASH.format = (function () {
  const cfg = DASH.config;

  function currency(v) {
    // Valores grandes abreviados para leitura a distância: R$ 8,45 mi / R$ 805 mil
    if (Math.abs(v) >= 1e9) return "R$ " + number(v / 1e9, 2) + " bi";
    if (Math.abs(v) >= 1e6) return "R$ " + number(v / 1e6, Math.abs(v) < 1e8 ? 2 : 1) + " mi";
    if (Math.abs(v) >= 1e3) return "R$ " + number(v / 1e3, 0) + " mil";
    return v.toLocaleString(cfg.locale, { style: "currency", currency: cfg.currency });
  }

  function number(v, digits) {
    return v.toLocaleString(cfg.locale, {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits || 0
    });
  }

  function percent(v, digits) {
    const d = digits === undefined ? 1 : digits;
    return number(v * 100, d) + "%";
  }

  function signedPercent(v) {
    const sign = v > 0 ? "+" : "";
    return sign + percent(v);
  }

  function value(v, kind) {
    if (kind === "currency") return currency(v);
    if (kind === "percent") return percent(v);
    return number(v);
  }

  // Horário de Brasília (UTC−3, sem horário de verão desde 2019), independente do fuso
  // configurado na TV. Devolve um Date cujos campos getUTC* são a hora de Brasília.
  const BRT_OFFSET_MS = -3 * 60 * 60 * 1000;
  function brasilia(date) {
    return new Date((date ? date.getTime() : Date.now()) + BRT_OFFSET_MS);
  }

  function time(date) {
    const b = brasilia(date);
    const hh = String(b.getUTCHours()).padStart(2, "0");
    const mm = String(b.getUTCMinutes()).padStart(2, "0");
    return hh + ":" + mm;
  }

  return { currency: currency, number: number, percent: percent,
           signedPercent: signedPercent, value: value, time: time, brasilia: brasilia };
})();
