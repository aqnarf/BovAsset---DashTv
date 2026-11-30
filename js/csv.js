/*
 * PARSER DE CSV + CONVERSÃO PARA O MODELO DO PAINEL
 * Esquema oficial: docs/fonte-de-dados.md (tipo,id,rotulo,periodo,valor,anterior,formato,ordem).
 * Exemplo: data/sample.csv. Aceita aspas, vírgulas em campo, separador , ou ;.
 */
window.DASH = window.DASH || {};

DASH.csv = (function () {
  function detectDelimiter(headerLine) {
    return (headerLine.match(/;/g) || []).length > (headerLine.match(/,/g) || []).length ? ";" : ",";
  }

  // Parser RFC 4180 simplificado: aspas duplas, "" escapado, quebras de linha em campo.
  function parse(text) {
    text = String(text || "").replace(/^﻿/, "");
    const delim = detectDelimiter(text.split(/\r?\n/, 1)[0] || "");
    const rows = [];
    let row = [], field = "", inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
        } else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === delim) { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); field = "";
        rows.push(row); row = [];
      } else field += c;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim() !== ""));
  }

  function toNumber(s) {
    s = String(s == null ? "" : s).trim().replace(/[R$\s%]/g, "");
    if (s === "") return NaN;
    // Esquema oficial usa ponto decimal. Tolera "1.234,56" e "1234,56" por segurança.
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    return Number(s);
  }

  // "2026-11" -> "Nov"
  const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  function periodoLabel(p) {
    const m = /^(\d{4})-(\d{1,2})/.exec(p || "");
    return m && MESES[Number(m[2]) - 1] ? MESES[Number(m[2]) - 1] : (p || "");
  }

  // Converte linhas (array de arrays) no formato de DASH.sampleData.
  // Esquema: tipo,id,rotulo,periodo,valor,anterior,formato,ordem (docs/fonte-de-dados.md).
  // Linha com valor inválido ou tipo desconhecido é descartada; só falha se não sobrar nenhum KPI.
  function toModel(rows) {
    if (rows.length < 2) throw new Error("CSV vazio");
    const head = rows[0].map(h => h.trim().toLowerCase());
    ["tipo", "id", "rotulo", "valor"].forEach(n => {
      if (head.indexOf(n) < 0) throw new Error("Coluna ausente: " + n);
    });
    const items = rows.slice(1).map((r, i) => {
      const o = { _i: i };
      head.forEach((h, c) => { o[h] = (r[c] || "").trim(); });
      o.tipo = o.tipo.toLowerCase();
      o.v = toNumber(o.valor);
      o.ordem = isNaN(Number(o.ordem)) || o.ordem === "" ? 1e9 : Number(o.ordem);
      return o;
    }).filter(o => !isNaN(o.v) || o.tipo === "meta");

    const byOrder = (a, b) => a.ordem - b.ordem || a._i - b._i;
    const of = t => items.filter(o => o.tipo === t).sort(byOrder);

    const model = { kpis: [], monthly: [], ranking: [], monthlyId: "", rankingId: "", meta: {} };
    of("kpi").forEach(o => {
      const prev = toNumber(o.anterior);
      model.kpis.push({
        id: o.id, label: o.rotulo, value: o.v, format: o.formato || "number",
        delta: !isNaN(prev) && prev !== 0 ? (o.v - prev) / Math.abs(prev) : 0
      });
    });
    // Primeira série encontrada alimenta o gráfico mensal.
    const series = of("serie");
    if (series.length) {
      const first = series[0].id;
      model.monthlyId = first;
      series.filter(o => o.id === first)
        .forEach(o => model.monthly.push({ label: periodoLabel(o.periodo), value: o.v }));
    }
    const rank = of("ranking");
    if (rank.length) {
      const first = rank[0].id;
      model.rankingId = first;
      rank.filter(o => o.id === first).forEach(o => model.ranking.push({ name: o.rotulo, value: o.v }));
    }
    of("meta").forEach(o => { model.meta[o.id] = o.valor; });

    if (!model.kpis.length) throw new Error("Nenhum KPI válido no CSV");
    return model;
  }

  return { parse: parse, toNumber: toNumber, toModel: toModel };
})();
