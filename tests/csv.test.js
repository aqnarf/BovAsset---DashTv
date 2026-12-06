// Teste do parser da planilha.  Uso: node tests/csv.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const root = path.join(__dirname, "..");
const ctx = { window: {}, console };
ctx.window = ctx; vm.createContext(ctx);
["js/config.js", "js/format.js", "js/csv.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx));
const csv = ctx.DASH.csv;
const load = f => csv.toModel(csv.parse(fs.readFileSync(path.join(root, f), "utf8")));

// 1) Exemplo oficial (vírgula como separador, ponto decimal)
const a = load("data/sample.csv");
assert.strictEqual(a.kpis.length, 4);
assert.strictEqual(a.kpis[0].id, "capital_ativo");
assert.ok(Math.abs(a.kpis[0].delta - (8450000 / 7600000 - 1)) < 1e-9);
assert.strictEqual(a.kpis[1].delta, null);
assert.strictEqual(a.indicadores.length, 5);
assert.strictEqual(a.indicadores[3].format, "percent+");
assert.strictEqual(a.series.capital_ativo.points.length, 12);
assert.strictEqual(a.series.rendimentos.points[0].label, "Jul");
assert.strictEqual(a.produtos.length, 7);
assert.strictEqual(a.produtos.reduce((s, p) => s + p.value, 0), 8450000);
assert.strictEqual(a.assessores.length, 6);
assert.deepStrictEqual(["clientes", "mes", "ano", "historico"].map(k => a.assessores.reduce((s, r) => s + r[k], 0)), [324, 805000, 5200000, 9900000]);
assert.strictEqual(a.regioes.length, 5);
assert.strictEqual(a.perfil.length, 5);
assert.strictEqual(a.updatedAt.getHours(), 10);

// 2) Arquivo de importação pt-BR (; e vírgula decimal) dá o mesmo modelo
const b = load("data/planilha-importar.csv");
assert.strictEqual(JSON.stringify(b), JSON.stringify(a));

// 3) Formatos que o Sheets pt-BR exporta
assert.strictEqual(csv.toNumber("0,58"), 0.58);
assert.strictEqual(csv.toNumber("1.320.000"), 1320000);
assert.strictEqual(csv.toNumber("R$ 1.320.000,00"), 1320000);
assert.strictEqual(csv.parseDate("21/01/2025 10:24:00").getDate(), 21);

// 4) Planilha antiga (só kpi/serie) continua válida; blocos novos ficam vazios
const c = csv.toModel(csv.parse("tipo,id,rotulo,periodo,valor\nkpi,x,X,,10\nserie,cap,Cap,2026-01,5"));
assert.strictEqual(c.kpis.length, 1);
assert.strictEqual(c.produtos.length, 0);

// 5) Formato com sinal
assert.strictEqual(ctx.DASH.format.currency(8450000), "R$ 8,45 mi");
console.log("ok — todos os testes passaram");

// 6) Planilha em abas (formato recomendado)
const tabs = {
  visao: csv.parse("Nome,Onde,Valor,Mês anterior,Formato,Descrição\nCapital ativo,Card,\"R$ 8.450.000,00\",7600000,Moeda,Capital em operação\nCrescimento mensal da base,Faixa,\"8,0%\",,Percentual com sinal,"),
  evolucao: csv.parse("Mês,Capital ativo (R$),Investidores,Rendimentos distribuídos (R$)\n2024-11,7600000,300,90000\n2024-12,8450000,324,110000\n01/01/2025,8500000,330,"),
  portfolio: csv.parse("Modelo,Empresa,Capital ativo (R$),,Total geral (calculado)\nBAGI,Capital Grãos,2850000,,2850000\n,,,,\n"),
  assessoria: csv.parse("Assessor,Clientes,Captação no mês (R$),Captação no ano (R$),Captação histórica (R$)\nPaulo Figueiredo,85,185000,1200000,2500000"),
  presenca: csv.parse("Indicador,Valor,Complemento\nUnidades federativas,12,de 27"),
  regioes: csv.parse("Região,Participação\nNordeste,58%\nSudeste,\"0,24\""),
  perfil: csv.parse("Faixa de aplicação,Participação\nAté 10 mil,18"),
  atualizacao: csv.parse("Campo,Valor\nData de referência,06/12/2026 15:30:00")
};
const t = csv.fromTabs(tabs);
assert.strictEqual(t.kpis[0].value, 8450000);
assert.strictEqual(t.kpis[0].id, "capital_ativo");
assert.ok(Math.abs(t.kpis[0].delta - (8450000 / 7600000 - 1)) < 1e-9);
assert.strictEqual(t.indicadores[0].format, "percent+");
assert.ok(Math.abs(t.indicadores[0].value - 0.08) < 1e-9);
assert.strictEqual(t.series.capital_ativo.points.map(p => p.label).join(), "Nov,Dez,Jan");
assert.strictEqual(t.series.rendimentos.points.length, 2);
assert.strictEqual(t.produtos.length, 1);
assert.strictEqual(t.assessores[0].mes, 185000);
assert.strictEqual(t.presenca[0].detail, "de 27");
assert.strictEqual(t.regioes.map(r => r.value).join(), "0.58,0.24");
assert.strictEqual(t.perfil[0].value, 0.18);
assert.strictEqual(t.updatedAt.getMonth(), 11);
console.log("ok — abas");
assert.strictEqual(csv.toNumber("R$ 805.000"), 805000);
