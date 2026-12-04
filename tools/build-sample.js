// Regenera js/sample-data.js a partir de data/sample.csv.  Uso: node tools/build-sample.js
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const file = path.join(root, "js/sample-data.js");
const csv = fs.readFileSync(path.join(root, "data/sample.csv"), "utf8");
const src = fs.readFileSync(file, "utf8").replace(/DASH\.sampleCsv = [\s\S]*?;\n\nDASH\.sampleData/,
  "DASH.sampleCsv = " + JSON.stringify(csv) + ";\n\nDASH.sampleData");
fs.writeFileSync(file, src);
console.log("js/sample-data.js atualizado");
