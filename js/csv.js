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
    s = String(s == null ? "" : s).trim();
    // Célula formatada como % no Sheets sai "58%" ou "58,0%": vira 0,58.
    const pct = /%$/.test(s);
    const money = /R\$/.test(s); // "R$ 805.000": ponto é separador de milhar
    s = s.replace(/[R$\s%\u00a0]/g, "");
    if (pct) { const n = toNumber(s); return isNaN(n) ? n : n / 100; }
    if (s === "") return NaN;
    // Aceita ponto decimal (esquema oficial) e o formato pt-BR do Sheets: "1.234,56", "0,58".
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (money || (s.match(/\./g) || []).length > 1) s = s.replace(/\./g, ""); // "1.320.000"
    return Number(s);
  }

  // "2026-11" -> "Nov"
  const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  function periodoLabel(p) {
    const m = /^(\d{4})-(\d{1,2})/.exec(p || "");
    if (m && MESES[Number(m[2]) - 1]) return MESES[Number(m[2]) - 1];
    const b = /^(?:\d{1,2}\/)?(\d{1,2})\/(\d{4})/.exec(p || ""); // "11/2026" ou "01/11/2026" (data)
    if (b && MESES[Number(b[1]) - 1]) return MESES[Number(b[1]) - 1];
    const n = /^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/i.exec(p || ""); // "nov/2026"
    return n ? n[1].charAt(0).toUpperCase() + n[1].slice(1).toLowerCase() : (p || "");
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

  /* ======================================================================
   * PLANILHA EM ABAS (formato recomendado; ver docs/fonte-de-dados.md)
   * Uma aba por bloco, com cabeçalhos em português e uma linha por item.
   * As colunas são achadas pelo nome do cabeçalho (sem acento, sem "(R$)"),
   * então a ordem das colunas e colunas extras (ex.: conferências) não atrapalham.
   * ==================================================================== */
  function norm(h) {
    return String(h || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }
  function slug(s) { return norm(s).replace(/ /g, "_"); }

  // rows (array de arrays) -> [{ cabeçalho normalizado: texto }], só linhas com a 1ª coluna preenchida
  function records(rows) {
    if (!rows || rows.length < 2) return [];
    const head = rows[0].map(norm);
    return rows.slice(1).map(r => {
      const o = {};
      head.forEach((h, c) => { if (h && !(h in o)) o[h] = (r[c] || "").trim(); });
      o._first = (r[0] || "").trim();
      return o;
    }).filter(o => o._first !== "");
  }
  // Primeira coluna cujo nome começa com um dos prefixos
  function col(o, prefixes) {
    for (const k in o) if (prefixes.some(p => k.indexOf(p) === 0)) return o[k];
    return "";
  }

  const FORMATOS = {
    "moeda": "currency", "currency": "currency", "r": "currency",
    "numero": "number", "number": "number",
    "percentual": "percent", "percent": "percent", "porcentagem": "percent",
    "numero com sinal": "number+", "number+": "number+",
    "percentual com sinal": "percent+", "percent+": "percent+",
    "texto": "text", "text": "text"
  };
  function formato(s, fallback) {
    const raw = String(s || "").trim().toLowerCase();
    if (FORMATOS[raw]) return FORMATOS[raw];
    return FORMATOS[norm(s)] || fallback || "number";
  }

  // Séries da aba de evolução: cabeçalho -> id usado pelo painel
  const SERIES_COLS = [
    { id: "capital_ativo", prefix: "capital", label: "Evolução do capital ativo", format: "currency" },
    { id: "investidores", prefix: "investidor", label: "Evolução da base de investidores", format: "number" },
    { id: "rendimentos", prefix: "rendimento", label: "Rendimentos distribuídos", format: "currency" }
  ];

  // tabs: { visao, evolucao, portfolio, assessoria, presenca, regioes, perfil, atualizacao } -> rows
  function fromTabs(tabs) {
    const model = { kpis: [], indicadores: [], series: {}, produtos: [], assessores: [],
      presenca: [], regioes: [], perfil: [], meta: {}, updatedAt: null };

    records(tabs.visao).forEach(o => {
      const v = toNumber(col(o, ["valor"]));
      if (isNaN(v)) return;
      const prev = toNumber(col(o, ["mes anterior", "anterior"]));
      const item = {
        id: slug(o._first), label: o._first, value: v,
        format: formato(col(o, ["formato"]), "number"),
        hint: col(o, ["descricao", "detalhe"]),
        delta: !isNaN(prev) && prev !== 0 ? (v - prev) / Math.abs(prev) : null
      };
      (/^faixa|^indicador|^pequen/.test(norm(col(o, ["onde", "posicao", "tipo"]))) ? model.indicadores : model.kpis).push(item);
    });

    const evo = records(tabs.evolucao);
    if (evo.length) {
      const headKeys = Object.keys(evo[0]);
      SERIES_COLS.forEach(sc => {
        const key = headKeys.filter(k => k.indexOf(sc.prefix) === 0)[0];
        if (!key) return;
        const pts = [];
        evo.forEach(o => {
          const v = toNumber(o[key]);
          if (!isNaN(v)) pts.push({ label: periodoLabel(o._first), value: v });
        });
        if (pts.length) model.series[sc.id] = { id: sc.id, label: sc.label, format: sc.format, points: pts };
      });
    }

    records(tabs.portfolio).forEach(o => {
      const v = toNumber(col(o, ["capital", "valor"]));
      if (!isNaN(v)) model.produtos.push({ code: o._first, company: col(o, ["empresa"]) || "—", value: v });
    });

    records(tabs.assessoria).forEach(o => {
      const n = k => { const v = toNumber(col(o, k)); return isNaN(v) ? 0 : v; };
      model.assessores.push({ id: slug(o._first), name: o._first,
        clientes: n(["clientes"]), mes: n(["captacao no mes", "mes"]),
        ano: n(["captacao no ano", "ano"]), historico: n(["captacao historica", "historico"]),
        foto: col(o, ["foto", "foto url", "url da foto", "imagem"]) || "" });
    });

    records(tabs.presenca).forEach(o => {
      const v = toNumber(col(o, ["valor", "quantidade"]));
      if (!isNaN(v)) model.presenca.push({ id: slug(o._first), label: o._first, value: v,
        detail: col(o, ["complemento", "detalhe"]), format: "number" });
    });

    [["regioes", "regioes"], ["perfil", "perfil"]].forEach(pair => {
      records(tabs[pair[0]]).forEach(o => {
        const v = toNumber(col(o, ["participacao", "percentual", "valor"]));
        // Aceita 58% (célula em %), 0,58 ou 58 (número inteiro = pontos percentuais).
        if (!isNaN(v)) model[pair[1]].push({ id: slug(o._first), label: o._first, value: v > 1 ? v / 100 : v, format: "percent" });
      });
    });

    records(tabs.atualizacao).forEach(o => {
      if (/referencia|atualiz/.test(norm(o._first))) model.meta.atualizado_em = col(o, ["valor", "data"]);
    });
    if (model.meta.atualizado_em) model.updatedAt = parseDate(model.meta.atualizado_em);

    const filled = model.kpis.length + model.indicadores.length + Object.keys(model.series).length +
      model.produtos.length + model.assessores.length + model.regioes.length + model.perfil.length;
    if (!filled) throw new Error("Nenhum dado válido nas abas da planilha");
    return model;
  }

  /* ======================================================================
   * VERSÃO DOS ASSESSORES (?modo=assessores): abas "Assessores - ..."
   * tabs: { metas, ofertas, avisos } -> rows
   * Datas viram "AAAA-MM-DD" (texto) para comparar com o dia de hoje em Brasília.
   * ==================================================================== */
  function isoDate(s) {
    const d = parseDate(s);
    if (!d || isNaN(d.getTime())) return "";
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  // Aba que não existe: o gviz devolve a 1ª aba da planilha (ex.: "Instruções") em vez de erro.
  // Por isso cada aba só é aceita se o cabeçalho tiver as colunas esperadas.
  function hasCols(rows, prefixes) {
    if (!rows || !rows.length) return false;
    const head = rows[0].map(norm);
    return prefixes.every(p => head.some(h => h.indexOf(p) === 0));
  }

  function fromTabsAssessores(tabs) {
    const model = { ranking: [], ofertas: [], avisos: [] };
    const num = (o, k) => { const v = toNumber(col(o, k)); return isNaN(v) ? 0 : v; };

    if (hasCols(tabs.metas, ["meta", "captacao"])) records(tabs.metas).forEach(o => {
      model.ranking.push({ id: slug(o._first), name: o._first,
        meta: num(o, ["meta"]), mes: num(o, ["captacao", "captado"]),
        foto: col(o, ["foto", "foto url", "url da foto", "imagem"]) || "" });
    });

    if (hasCols(tabs.ofertas, ["captado", "limite"])) records(tabs.ofertas).forEach(o => {
      model.ofertas.push({ id: slug(o._first), name: o._first, company: col(o, ["empresa"]),
        captado: num(o, ["captado", "captacao"]), limite: num(o, ["limite", "meta", "valor total"]),
        prazo: isoDate(col(o, ["encerra", "prazo", "data"])) });
    });

    // 1ª coluna é o aviso; sem data = comunicado fixo no topo da lista.
    // (Data em coluna própria: o gviz descarta texto numa coluna de datas.)
    if (hasCols(tabs.avisos, ["aviso", "data"])) records(tabs.avisos).forEach(o => {
      const date = isoDate(col(o, ["data", "quando", "dia"]));
      model.avisos.push({ id: slug(o._first + " " + date), date: date, title: o._first,
        detail: col(o, ["detalhe", "descricao", "local", "complemento"]) });
    });

    const filled = model.ranking.length + model.ofertas.length + model.avisos.length;
    if (!filled) throw new Error("Nenhum dado válido nas abas dos assessores");
    return model;
  }

  return { parse: parse, toNumber: toNumber, toModel: toModel, parseDate: parseDate, fromTabs: fromTabs,
           fromTabsAssessores: fromTabsAssessores };
})();
