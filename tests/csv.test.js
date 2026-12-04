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
