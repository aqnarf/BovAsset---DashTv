/*
 * DADOS FIXOS DE EXEMPLO
 * Mesmo formato que o parser de CSV vai entregar na fase 4.
 * Substitua pelos campos reais definidos na fase 1.
 */
window.DASH = window.DASH || {};

DASH.sampleData = {
  kpis: [
    { id: "patrimonio", label: "Patrimônio total",   value: 12845300, format: "currency", delta: 0.024 },
    { id: "captacao",   label: "Captação no mês",    value: 1320000,  format: "currency", delta: 0.118 },
    { id: "rentab",     label: "Rentabilidade 12m",  value: 0.137,    format: "percent",  delta: -0.006 },
    { id: "clientes",   label: "Clientes ativos",    value: 482,      format: "number",   delta: 0 }
  ],

  monthly: [
    { label: "Jun", value: 820000 },
    { label: "Jul", value: 940000 },
    { label: "Ago", value: 760000 },
    { label: "Set", value: 1105000 },
    { label: "Out", value: 1010000 },
    { label: "Nov", value: 1320000 }
  ],

  ranking: [
    { name: "Ativo Alfa",   value: 0.082 },
    { name: "Ativo Beta",   value: 0.061 },
    { name: "Ativo Gama",   value: 0.047 },
    { name: "Ativo Delta",  value: 0.012 },
    { name: "Ativo Épsilon", value: -0.019 }
  ]
};
