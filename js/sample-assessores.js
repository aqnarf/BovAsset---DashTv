/*
 * DADOS DE EXEMPLO DA VERSÃO DOS ASSESSORES (?modo=assessores)
 * Mesmo formato que DASH.csv.fromTabsAssessores devolve. As datas são relativas a hoje
 * (horário de Brasília), para o exemplo nunca ficar com ofertas encerradas.
 * Nessa versão, substitui DASH.sampleData (o exemplo usado quando a planilha falha).
 */
window.DASH = window.DASH || {};

DASH.sampleAssessores = (function () {
  const b = DASH.format.brasilia();
  function day(offset) {
    const d = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate() + offset));
    return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2);
  }
  return {
    ranking: [
      { id: "bianca_costa", name: "Bianca Costa", meta: 900000, mes: 812000, novos: 7, reunioes: 21 },
      { id: "thiago_santana", name: "Thiago Santana", meta: 800000, mes: 655000, novos: 5, reunioes: 18 },
      { id: "hanna_ferreira", name: "Hanna Ferreira", meta: 700000, mes: 598000, novos: 6, reunioes: 16 },
      { id: "paulo_figueiredo", name: "Paulo Figueiredo", meta: 700000, mes: 431000, novos: 3, reunioes: 12 },
      { id: "thiago_santos", name: "Thiago Santos", meta: 600000, mes: 352000, novos: 2, reunioes: 11 },
      { id: "assessoria_externa", name: "Assessoria Externa", meta: 300000, mes: 212000, novos: 1, reunioes: 4 }
    ],
    funil: [
      { id: "contatos", label: "Contatos", value: 240 },
      { id: "reunioes", label: "Reuniões", value: 82 },
      { id: "propostas", label: "Propostas", value: 41 },
      { id: "fechamentos", label: "Fechamentos", value: 24 }
    ],
    ofertas: [
      { id: "bagi", name: "BAGI", company: "Capital Grãos", captado: 1850000, limite: 2500000, prazo: day(5) },
      { id: "bapc", name: "BAPC", company: "BovCapital", captado: 920000, limite: 2000000, prazo: day(18) },
      { id: "baen", name: "BAEN", company: "BovEnergy", captado: 410000, limite: 1500000, prazo: day(32) },
      { id: "bafz", name: "BAFZ", company: "BovCapital", captado: 1240000, limite: 1500000, prazo: day(3) }
    ],
    avisos: [
      { id: "fixo_1", date: "", title: "Fechamento do mês: lançar as captações no CRM até o último dia útil", detail: "Comunicado da diretoria" },
      { id: "a1", date: day(0), title: "Reunião de pipeline da equipe", detail: "16h · sala de reuniões" },
      { id: "a2", date: day(2), title: "Live com investidores: resultado do ciclo", detail: "19h · YouTube" },
      { id: "a3", date: day(6), title: "Visita à fazenda parceira", detail: "Saída às 7h · confirmar presença" },
      { id: "a4", date: day(9), title: "Treinamento: novo modelo BAPC", detail: "10h · online" }
    ]
  };
})();

if (DASH.mode === "assessores") DASH.sampleData = DASH.sampleAssessores;
