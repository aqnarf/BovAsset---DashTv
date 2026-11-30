# Checklist: leitura a 3 metros e margens

Objetivo: confirmar que o painel é legível a 3 m e nada importante fica cortado pela TV (overscan).

**Preparação**
- [ ] TV na posição final, com o painel em tela cheia
- [ ] Ambiente com a luz normal do dia e outra vez à noite
- [ ] Modo de imagem da TV: *Padrão* ou *Filme* (anote qual: ________)
- [ ] Trena ou passos medidos a 3 m do sofá/ponto de visão

**Leitura a 3 m**
- [ ] Título da tela ("Visão geral", "Captação mensal", "Destaques do mês") lido sem esforço
- [ ] Valores dos KPIs (patrimônio, captação, rentabilidade, clientes) lidos sem esforço
- [ ] Rótulos menores (legendas, rodapé "Atualizado às…") lidos com um pouco de atenção
- [ ] Contraste bom: texto claro sobre o fundo escuro, sem zona com brilho ilegível
- [ ] Barras e variações (▲ ▼ ●) diferenciáveis, inclusive a cor vermelha e a verde para quem tem daltonismo

**Margem de segurança (overscan)**
- [ ] Abra o painel com `?debug=1` na URL: o contorno tracejado da área segura aparece
- [ ] Todo o conteúdo fica dentro do contorno tracejado
- [ ] Nenhuma borda do cartão, título ou rodapé está cortada
- [ ] Se algo sair da área segura, ajuste `--safe-x` e `--safe-y` em `css/tokens.css` e teste de novo

**Telas**
- [ ] Tela 1 (KPIs): os 4 cartões cabem e nenhum texto transborda
- [ ] Tela 2 (barras): os 6 meses aparecem e os valores não se sobrepõem
- [ ] Tela 3 (destaques): os 5 itens cabem e o valor negativo aparece em vermelho

**Registro**
- Distância usada: ______ m
- Problemas encontrados: ______________________________________________
- Ajustes feitos (tokens alterados): __________________________________
