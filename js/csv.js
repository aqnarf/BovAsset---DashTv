/*
 * PARSER DE CSV + CONVERSÃO PARA O MODELO DO PAINEL
 * Esquema oficial: docs/fonte-de-dados.md (tipo,id,rotulo,periodo,valor,anterior,formato,ordem,detalhe).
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
    // Aceita ponto decimal (esquema oficial) e o formato pt-BR do Sheets: "1.234,56", "0,58".
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, ""); // "1.320.000"
    return Number(s);
  }

  // "2026-11" -> "Nov"
  const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  function periodoLabel(p) {
    const m = /^(\d{4})-(\d{1,2})/.exec(p || "");
    if (m && MESES[Number(m[2]) - 1]) return MESES[Number(m[2]) - 1];
    const b = /^(\d{1,2})\/(\d{4})$/.exec(p || ""); // "11/2026"
    return b && MESES[Number(b[1]) - 1] ? MESES[Number(b[1]) - 1] : (p || "");
  }

  // Data de "meta,atualizado_em": aceita "2025-01-21 10:24" e "21/01/2025 10:24:00" (Sheets pt-BR).
  function parseDate(s) {
    s = String(s || "").trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
    return null;
  }

  // Colunas das linhas "assessor" (coluna periodo).
  const ASSESSOR_COLS = ["clientes", "mes", "ano", "historico"];

  // Converte linhas (array de arrays) no modelo do painel (mesmo formato de DASH.sampleData).
  // Esquema e tipos: docs/fonte-de-dados.md.
  // Linha com valor inválido ou tipo desconhecido é descartada. Blocos ausentes ficam vazios
  // (o render mostra o exemplo naquele bloco, marcado como "exemplo").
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
      o.detalhe = o.detalhe || "";
      o.v = toNumber(o.valor);
      o.ordem = isNaN(toNumber(o.ordem)) ? 1e9 : toNumber(o.ordem);
      return o;
    }).filter(o => !isNaN(o.v) || o.tipo === "meta");

    const byOrder = (a, b) => a.ordem - b.ordem || a._i - b._i;
    const of = t => items.filter(o => o.tipo === t).sort(byOrder);
    const card = o => {
      const prev = toNumber(o.anterior);
      return {
        id: o.id, label: o.rotulo, value: o.v, format: o.formato || "number", hint: o.detalhe,
        delta: !isNaN(prev) && prev !== 0 ? (o.v - prev) / Math.abs(prev) : null
      };
    };
    const simple = o => ({ id: o.id, label: o.rotulo, value: o.v, detail: o.detalhe, format: o.formato || "number" });

    const model = {
      kpis: of("kpi").map(card),
      indicadores: of("indicador").map(card),
      series: {},
      produtos: of("produto").map(o => ({ code: o.rotulo || o.id, company: o.detalhe || "—", value: o.v })),
      assessores: [],
      presenca: of("presenca").map(simple),
      regioes: of("regiao").map(simple),
      perfil: of("perfil").map(simple),
      meta: {},
      updatedAt: null
    };

    of("serie").forEach(o => {
      const s = model.series[o.id] || (model.series[o.id] = { id: o.id, label: o.rotulo, format: o.formato || "number", points: [] });
      s.points.push({ label: periodoLabel(o.periodo), value: o.v });
    });

    // Assessores: uma linha por assessor e coluna (periodo = clientes | mes | ano | historico).
    const byId = {};
    of("assessor").forEach(o => {
      let a = byId[o.id];
      if (!a) { a = byId[o.id] = { id: o.id, name: o.rotulo, ordem: o.ordem }; model.assessores.push(a); }
      const col = (o.periodo || "").toLowerCase().replace("ê", "e").replace("ó", "o");
      if (ASSESSOR_COLS.indexOf(col) >= 0) a[col] = o.v;
      a.ordem = Math.min(a.ordem, o.ordem);
    });
    model.assessores.sort((a, b) => a.ordem - b.ordem);

    of("meta").forEach(o => { model.meta[o.id] = o.valor; });
    if (model.meta.atualizado_em) model.updatedAt = parseDate(model.meta.atualizado_em);

    const filled = model.kpis.length + model.indicadores.length + Object.keys(model.series).length +
      model.produtos.length + model.assessores.length + model.regioes.length + model.perfil.length;
    if (!filled) throw new Error("Nenhum dado válido no CSV");
    return model;
  }

  return { parse: parse, toNumber: toNumber, toModel: toModel, parseDate: parseDate };
})();
