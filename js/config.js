/*
 * CONFIGURAÇÃO
 * Tudo que é ajustável sem mexer na lógica fica aqui.
 */
window.DASH = window.DASH || {};

DASH.config = {
  // URL do Google Sheets publicado como CSV (fase 1/4).
  // Enquanto for null, o painel usa os dados fixos de js/sample-data.js.
  // Planilha publicada na web (Arquivo > Compartilhar > Publicar na web > CSV).
  dataUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vT93E6IZciAqcDv31vBZG_mzlO0M4dxIjcwh5mWvCbzX-5UO6VJKDAIzLD33E0RmquetLJ1-N0smgdD/pub?output=csv",

  // Planilha em abas (formato recomendado, ver docs/fonte-de-dados.md). Quando preenchido,
  // substitui o dataUrl acima. A planilha precisa estar compartilhada como
  // "Qualquer pessoa com o link: Leitor" para a TV conseguir ler.
  sheetId: "1EV4nJITxbkmT5HLzlAxjR-hICE7IT8Ezi0TtcpsSV_E",
  // Bloco do painel -> nome da aba (precisa ser idêntico ao da planilha)
  sheetTabs: {
    visao: "Visão geral",
    evolucao: "Evolução mensal",
    portfolio: "Portfólio",
    assessoria: "Assessoria",
    presenca: "Presença",
    regioes: "Regiões",
    perfil: "Perfil da carteira",
    atualizacao: "Atualização"
  },

  // Intervalo de atualização dos dados (ms). Sem recarregar a página.
  // TESTE: 1 min. Em produção, volte para 5 * 60 * 1000 (5 min).
  refreshMs: 1 * 60 * 1000,

  // Item que mudou na planilha ganha a badge "atualizado" e a dash vai para a tela dele.
  // A badge só some depois que a tela ficou visível por pelo menos este tempo (ms).
  updatedSeenMs: 5 * 1000,

  // Tela inicial (data-screen do index.html): onde a dash começa e para onde volta
  // depois de mostrar as atualizações. Trocar quando existir a página geral.
  homeScreen: "overview",

  // Tempo de cada tela na rotação automática (ms). Roteiro: 20 a 30 s.
  screenMs: 25 * 1000,

  // Sem input do controle por este tempo, volta ao modo idle (ms). Roteiro: 30 a 60 s.
  idleResumeMs: 45 * 1000,

  // Recarga completa 1x por dia, neste horário local (evita vazamento de memória
  // e traz versões novas do código).
  dailyReloadAt: { hour: 4, minute: 0 },

  // Dado é considerado desatualizado (rodapé em amarelo) após este tempo sem sucesso.
  staleAfterMs: 15 * 60 * 1000,

  // Comparação exibida ao lado da variação dos KPIs (a coluna "anterior" da planilha).
  deltaContext: "vs mês anterior",

  // KPIs em que subir é ruim (seta para cima fica vermelha). Use os ids da planilha.
  invertDelta: [],

  // Tipo do gráfico da tela "Captação mensal": "bar" ou "line".
  monthlyChartType: "bar",

  // Fotos dos assessores: sem a coluna "Foto" na planilha, mostra mascotes de teste
  // (img/mascotes). Desligue (false) quando as fotos reais estiverem na planilha.
  fotosTeste: true,

  locale: "pt-BR",
  currency: "BRL"
};

/*
 * VERSÕES DA DASH
 * O mesmo link serve a todas as versões. Sem parâmetro: versão institucional (Figma "dash",
 * uma tela, mesmos dados da recepção); ?modo=institucional dá no mesmo.
 * Com ?modo=assessores no fim do link: versão interna, com as telas e as abas abaixo
 * (mesma planilha, abas próprias). Ex.: https://aqnarf.github.io/BovAsset---DashTv/?modo=assessores
 * Com ?modo=recepcao: versão antiga da recepção (telas em rotação, config acima).
 */
DASH.config.modes = {
  assessores: {
    title: "BovAsset · Assessores",
    homeScreen: "team",
    // Bloco do painel -> nome da aba na mesma planilha (sheetId acima)
    sheetTabs: {
      metas: "Assessores - Metas",
      ofertas: "Assessores - Ofertas",
      avisos: "Assessores - Avisos"
    },
    // Oferta com prazo a até este número de dias fica em destaque (urgente)
    offerUrgentDays: 7,
    // Máximo de itens nos blocos de ofertas e de avisos (a tela é uma só: o resto não cabe)
    maxOffers: 3,
    maxNotices: 3,
    // Máximo de assessores no ranking (os demais entram só na linha "Equipe")
    maxRanking: 6,
    // Topo e rodapé no layout novo (o mesmo da versão institucional)
    headerLabel: "Equipe de assessores",
    versionLabel: "v.0.0 Alpha",
    // Entrada leve dos itens na 1ª exibição (ms por item; 0 desliga) e intervalo entre blocos
    enterMs: 700,
    enterStepMs: 90
  },

  // Nova versão do Figma (frame "dash"): ?modo=institucional. Uma tela só, sem rotação.
  // Lê as mesmas abas da recepção (sheetTabs acima); usa só a aba "Visão geral".
  institucional: {
    title: "BovAsset Intelligence · Performance institucional",
    homeScreen: "institucional",
    // Texto ao lado do logo e versão no rodapé
    headerLabel: "Performance institucional",
    versionLabel: "v.0.0 Alpha",
    // Efeito dos valores crescendo: duração da contagem (ms). 0 desliga.
    countUpMs: 1600,
    // Espera antes da 1ª contagem, para a tela terminar de aparecer (ms)
    countUpDelayMs: 500,
    // Entrada leve dos itens na 1ª exibição (ms por item; 0 desliga) e intervalo entre blocos
    enterMs: 700,
    enterStepMs: 90,
    // Bloco "Performance da assessoria" (dado interno: false tira da tela)
    showAssessoria: true,
    // Máximo de linhas no portfólio e na tabela da assessoria (a tela é uma só)
    maxPortfolio: 7,
    maxAssessores: 6,
    // Meses no gráfico de barras do rendimento distribuído
    rendimentoMeses: 6
  }
};

// Versão ativa. Sem parâmetro (link padrão): "institucional", a versão do Figma.
// A recepção antiga (com rotação de telas) fica em ?modo=recepcao (internamente "publico").
// Aceita também ?modo=interno (assessores) e ?modo=institucional (igual ao padrão).
DASH.defaultMode = "institucional";
DASH.mode = (function () {
  const q = typeof location !== "undefined" ? location.search : "";
  const m = /[?&]modo=([\w-]+)/.exec(q);
  let k = m ? m[1].toLowerCase() : "";
  if (k === "interno" || k === "interna" || k === "assessor") k = "assessores";
  if (k === "recepcao" || k === "publico" || k === "antiga") return "publico";
  return DASH.config.modes[k] ? k : DASH.defaultMode;
})();
if (DASH.mode !== "publico") {
  const over = DASH.config.modes[DASH.mode];
  for (const key in over) DASH.config[key] = over[key];
}
