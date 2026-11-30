# Fonte de dados (Fase 1)

Uma única aba do Google Sheets, publicada como CSV, em **formato longo**: cada linha é um dado. Para acrescentar um KPI ou um ponto de gráfico, basta incluir uma linha, sem criar colunas novas nem mexer no código.

## Colunas

| Coluna | Obrigatória | Descrição |
|---|---|---|
| `tipo` | sim | `kpi`, `serie`, `ranking` ou `meta` |
| `id` | sim | Agrupa linhas do mesmo conjunto (ex.: `captacao_mensal`) ou identifica o KPI |
| `rotulo` | sim | Texto exibido (nome do KPI, do ativo ou da série) |
| `periodo` | só em `serie` | Ponto do eixo X. Use `AAAA-MM` (ex.: `2026-11`); o front formata como "Nov" |
| `valor` | sim | Número com **ponto** decimal, sem símbolo (`0.137`, não `13,7%`) |
| `anterior` | opcional (KPI) | Valor do período anterior; o front calcula a variação `(valor - anterior) / anterior` |
| `formato` | sim | `currency` (R$), `percent` (0.137 vira 13,7%), `number` ou `text` |
| `ordem` | sim | Posição de exibição dentro do mesmo `tipo`/`id` |
| `onde` | opcional | Só documentação: em que tela e posição o campo aparece. O painel ignora esta coluna |

## Tipos

- **kpi**: um card por linha. Ex.: patrimônio, captação, rentabilidade, clientes.
- **serie**: pontos de um gráfico de linha/barras; todas as linhas com o mesmo `id` formam uma série, ordenadas por `ordem`.
- **ranking**: lista ordenada (ex.: melhores e piores ativos); linhas com o mesmo `id`.
- **meta**: informações auxiliares (ex.: data da última edição manual). Opcional.

## Mapeamento para o `sample-data.js` do esqueleto

| CSV | `DASH.sampleData` |
|---|---|
| linhas `kpi` | `kpis[]` com `{id, label: rotulo, value: valor, format: formato, delta: (valor-anterior)/anterior}` |
| linhas `serie` / `captacao_mensal` | `monthly[]` com `{label: mês de periodo, value: valor}` |
| linhas `ranking` / `ativos` | `ranking[]` com `{name: rotulo, value: valor}` |

O parser (fase 4) deve: ler o CSV com suporte a aspas e vírgulas, ignorar linhas vazias e `tipo` desconhecido, converter `valor`/`anterior` com `Number()` e, se der `NaN`, descartar só aquela linha (não a atualização inteira).

Exemplo completo com dados fictícios: [`data/sample.csv`](../data/sample.csv). Os números são idênticos aos de `js/sample-data.js`, exceto `anterior`, que foi calculado para reproduzir os mesmos deltas.

## Regras para quem edita a planilha

1. Não renomeie nem apague a linha 1 (cabeçalho).
2. Formate as colunas `valor` e `anterior` como **Número simples** (Formatar > Número > Número simples). Evita que o Sheets exporte "R$ 1.320.000,00" ou "13,7%".
3. Percentuais entram como decimal: 13,7% é `0.137`.
4. Se o Sheets estiver em português, ele pode aceitar vírgula na digitação, mas o CSV publicado sai com ponto quando a célula é número. Confira o CSV publicado (passo 6 do guia) antes de usar.

## Identificando os campos no painel

Abra o painel com `?debug=1` (ex.: `https://aqnarf.github.io/BovAsset---DashTv/?debug=1`). Cada campo ganha uma etiqueta amarela com o `tipo`, o `id` e a `ordem` da linha da planilha que o alimenta (ex.: `kpi · patrimonio · ordem 1`). A coluna `onde` da planilha descreve o mesmo caminho no sentido inverso: da linha para a tela.

## Atualização

O painel busca a planilha a cada 5 minutos (`refreshMs` em `js/config.js`). O rodapé mostra "Próxima em m:ss". O botão "↻ Atualizar" (ou a tecla **R** no teclado, ou o botão **vermelho** do controle Samsung) força a busca na hora e reinicia o contador. O Google leva alguns minutos para republicar a planilha depois de uma edição.
