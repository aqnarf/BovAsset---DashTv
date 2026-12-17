# Fonte de dados

## Formato recomendado: planilha em abas

Planilha de teste: [Dash BovAsset - dados (teste)](https://docs.google.com/spreadsheets/d/1EV4nJITxbkmT5HLzlAxjR-hICE7IT8Ezi0TtcpsSV_E/edit). Ela precisa estar compartilhada como **Qualquer pessoa com o link: Leitor** para a TV ler. O id e os nomes das abas ficam em `js/config.js` (`sheetId`, `sheetTabs`).

Uma aba por bloco, uma linha por item, cabeçalhos em português. A dash acha as colunas pelo nome do cabeçalho, então colunas extras (as cinza, calculadas) são ignoradas. A primeira coluna vazia encerra o item: linha sem nome não é lida.

| Aba | Colunas | Tela |
|---|---|---|
| Instruções | texto (não é lida) | — |
| Visão geral | Nome · Onde (`Card` ou `Faixa`) · Valor · Mês anterior · Formato · Descrição | 1 |
| Evolução mensal | Mês (`AAAA-MM`) · Capital ativo (R$) · Investidores · Rendimentos distribuídos (R$) | 2 |
| Portfólio | Modelo · Empresa · Capital ativo (R$) | 3 |
| Assessoria | Assessor · Clientes · Captação no mês (R$) · Captação no ano (R$) · Captação histórica (R$) · Foto (opcional) | 4 |
| Presença | Indicador · Valor · Complemento | 5 |
| Regiões | Região · Participação | 5 |
| Perfil da carteira | Faixa de aplicação · Participação | 5 |
| Atualização | Campo · Valor (não é mais exibida: o topo mostra a data e a hora do dia, ao vivo) | — |

Foto (opcional, abas "Assessoria" e "Assessores - Metas"): link de uma imagem pública ou link de compartilhamento do Google Drive com "qualquer pessoa com o link". Sem foto, aparece um mascote de teste (`fotosTeste` em js/config.js; com `false`, as iniciais).

Formato (Visão geral): `Moeda`, `Número`, `Percentual`, `Número com sinal`, `Percentual com sinal`. Valores podem estar formatados no Sheets (R$, %): a dash entende "R$ 8.450.000,00" e "58,0%". Cada aba é lida pelo endpoint `gviz` do Google (`/gviz/tq?tqx=out:csv&sheet=<aba>`). Aba que falhar mostra o exemplo naquele bloco, com a etiqueta "exemplo".

## Versão dos assessores (`?modo=assessores`)

Versão interna da dash, para a TV da equipe. Mesmo link do Pages com `?modo=assessores` no fim:
`https://aqnarf.github.io/BovAsset---DashTv/?modo=assessores`. Sem o parâmetro, a TV mostra a versão padrão (Performance institucional); a recepção antiga fica em `?modo=recepcao`.

É **uma tela só**, sem rotação, com quatro blocos: meta do mês da equipe, ranking, ofertas abertas e agenda/avisos.

Lê a **mesma planilha**, em abas próprias (nomes em `js/config.js`, `modes.assessores.sheetTabs`). Modelo pronto com as 3 abas e dados de exemplo: [`data/planilha-assessores-modelo.xlsx`](../data/planilha-assessores-modelo.xlsx). No Google Sheets: Arquivo > Importar > Fazer upload > **Inserir novas páginas**.

| Aba | Colunas | Bloco |
|---|---|---|
| Assessores - Metas | Assessor · Meta do mês (R$) · Captação no mês (R$) · Foto (opcional) | Meta do mês (soma da equipe) e ranking |
| Assessores - Ofertas | Produto · Empresa · Captado (R$) · Limite (R$) · Encerra em (data) | Ofertas abertas (as 3 que encerram primeiro) |
| Assessores - Avisos | Aviso · Data (vazia = comunicado fixo no topo) · Detalhe | Agenda e avisos (os 3 primeiros) |

- **Aba que não existe:** o Google devolve a primeira aba da planilha (as Instruções) no lugar dela. A dash só aceita a aba se o cabeçalho tiver as colunas acima; senão, mostra o exemplo com a etiqueta "exemplo".
- **Meta do mês:** a meta da equipe é a soma das metas individuais. O marcador na barra é o ritmo esperado hoje: a fração de dias úteis (seg a sex, horário de Brasília) já passados no mês; feriados não são descontados.
- **Ofertas e avisos:** prazo ou data no passado somem sozinhos. Oferta a até 7 dias do fim fica em laranja (`offerUrgentDays`). Quantidades em `maxOffers`, `maxNotices`, `maxRanking`.
- Textos longos são cortados com "…" para nada vazar do bloco.

## Formato antigo: uma aba em formato longo

Continua funcionando quando `sheetId` está vazio e `dataUrl` aponta para um CSV publicado. Descrição abaixo.

Uma única aba do Google Sheets, publicada como CSV, em **formato longo**: cada linha é um dado. Para acrescentar um KPI, um mês, um produto ou um assessor, basta incluir uma linha, sem mexer no código.

Modelo da planilha em abas: [`data/planilha-modelo.xlsx`](../data/planilha-modelo.xlsx) (importar no Google Drive).

Exemplo completo no formato antigo (os dados de demonstração do painel): [`data/sample.csv`](../data/sample.csv).
Para montar a planilha de teste de uma vez: [`data/planilha-importar.csv`](../data/planilha-importar.csv) (separador `;` e vírgula decimal, pronto para o Sheets em português). Passo a passo no fim deste arquivo.

## Colunas

| Coluna | Obrigatória | Descrição |
|---|---|---|
| `tipo` | sim | Qual bloco do painel a linha alimenta (tabela abaixo) |
| `id` | sim | Identifica o item ou agrupa linhas do mesmo conjunto (ex.: todas as linhas da série `capital_ativo`) |
| `rotulo` | sim | Texto exibido (nome do KPI, do modelo, do assessor, da região…) |
| `periodo` | depende | Em `serie`: mês no formato `AAAA-MM` (o painel mostra "Jan", "Fev"…). Em `assessor`: a coluna da tabela (`clientes`, `mes`, `ano` ou `historico`) |
| `valor` | sim | Número sem símbolo. Ponto ou vírgula decimal (`0.58` ou `0,58`). Percentual entra como fração: 58% é `0,58` |
| `anterior` | não | Só em `kpi`: valor do mês anterior. O painel mostra a variação "▲ +11,2% vs mês anterior". Vazio = sem variação |
| `formato` | sim | `currency` (R$ 8,45 mi), `percent` (58,0%), `number` (324) ou `text`. Com `+` no fim (`percent+`, `number+`) mostra o sinal: +8,0%, +24 |
| `ordem` | sim | Posição de exibição dentro do mesmo `tipo` |
| `detalhe` | não | Texto de apoio: frase sob o KPI, empresa responsável pelo produto, ou o "de 27" dos números de presença |
| `onde` | não | Só documentação: em que tela e posição o campo aparece. O painel ignora esta coluna |

## Tipos e telas

O painel tem 5 telas em rotação (25 s cada).

| `tipo` | Tela | O que vira | Observações |
|---|---|---|---|
| `kpi` | 1 · Visão geral | Cards grandes. O de menor `ordem` é o número principal | Se existir uma `serie` com o mesmo `id`, ela vira a mini tendência do card principal |
| `indicador` | 1 · Visão geral | Faixa de cards menores embaixo | Captação no mês/ano, novos investidores, crescimento da base |
| `serie` | 2 · Evolução | Gráficos. Ids usados: `capital_ativo` (linha, gráfico grande), `investidores` (linha), `rendimentos` (barras) | O título do gráfico é o `rotulo` da série. O painel calcula o "▲ +181,7% em 12 meses" |
| `produto` | 3 · Portfólio | Tabela "Por modelo": `rotulo` = modelo, `detalhe` = empresa responsável, `valor` = capital ativo | "Por empresa" e "Consolidado" são **somados pelo painel**: não precisa digitar |
| `assessor` | 4 · Assessoria | Tabela por assessor. 4 linhas por pessoa, mesmo `id` e `rotulo`, `periodo` = `clientes`, `mes`, `ano`, `historico` | A linha "Consolidado" é somada pelo painel |
| `presenca` | 5 · Base de investidores | Números grandes (UFs, municípios, regiões) | `detalhe` = complemento, ex.: `de 27` |
| `regiao` | 5 · Base de investidores | Barras "Distribuição da base por região" | Percentual (`0,58`) |
| `perfil` | 5 · Base de investidores | Barras "Capital aplicado por investidor" (faixas) | Percentual; a faixa maior fica em destaque |
| `meta` | todas | `atualizado_em` = data de referência mostrada no canto superior direito ("Posição de 21 jan 2025 · 10:24") | Aceita `2025-01-21 10:24` ou `21/01/2025 10:24` |

Bloco que ainda não existe na planilha aparece com os dados de exemplo e uma etiqueta amarela **exemplo**. Assim dá para migrar a planilha aos poucos sem buracos na tela.

## Regras para quem edita a planilha

1. Não renomeie nem apague a linha 1 (cabeçalho).
2. Formate `valor` e `anterior` como **Número simples** (Formatar > Número > Número simples). Evita "R$" ou "%" no CSV (o painel até tolera, mas é mais seguro).
3. Percentuais entram como fração: 58% é `0,58`; +88,4% é `0,884`.
4. Ao trocar o mês, atualize também a linha `meta,atualizado_em`.

## Montar a planilha de teste a partir do arquivo

1. Abra a planilha de teste no Google Sheets.
2. Arquivo > Importar > Fazer upload > escolha `data/planilha-importar.csv`.
3. Local de importação: **Substituir a página atual**. Tipo de separador: **Ponto e vírgula**. Deixe marcado "Converter texto em números, datas e fórmulas".
4. Importar. A aba publicada continua a mesma, então o link em `js/config.js` não muda. Em alguns minutos o Google republica e o painel pega os dados novos (ou aperte **R**).

## Identificando os campos no painel

Abra o painel com `?debug=1` (ex.: `https://aqnarf.github.io/BovAsset---DashTv/?debug=1`). Os campos ganham uma etiqueta amarela com o `tipo` e o `id` da linha que os alimenta.

## Atualização

O painel busca a planilha a cada 5 minutos (`refreshMs` em `js/config.js`). O rodapé mostra "Próxima em m:ss". O botão "↻ Atualizar" (ou a tecla **R**, ou o botão **vermelho** do controle Samsung) força a busca na hora. O Google leva alguns minutos para republicar a planilha depois de uma edição.

## Testes do parser

`node tests/csv.test.js` confere que `data/sample.csv` e `data/planilha-importar.csv` geram o mesmo modelo e que os totais batem. Depois de editar `data/sample.csv`, rode `node tools/build-sample.js` para atualizar o exemplo embutido no painel (`js/sample-data.js`).
