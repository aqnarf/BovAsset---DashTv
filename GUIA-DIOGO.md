# O que só você pode fazer

Tudo que está pronto em `/mnt/project-files/publicacao/` foi preparado pelo Claude. Os passos abaixo dependem da sua conta e da sua TV, por isso são seus. Faça na ordem.

## 1. Criar o repositório e publicar (≈ 20 min)

1. No GitHub, crie um repositório **público** chamado, por exemplo, `dash-tv` (o GitHub Pages gratuito exige repositório público).
2. Copie para a raiz do repositório: `index.html`, a pasta `css/`, a pasta `js/` e a pasta `.github/workflows/` (com `pages.yml`). Para a pasta `tv-app/`, crie um repositório separado ou guarde só no seu computador, porque ela não precisa ir para o site.
3. Em *Settings > Pages*, em **Source**, escolha **GitHub Actions**.
4. Faça um push na branch `main`. A aba *Actions* mostra o deploy. Ao terminar, a URL fica em *Settings > Pages*, no formato `https://aqnarf.github.io/dash-tv/`.
5. Abra a URL no celular e confirme que o painel carrega.

Se preferir a Cloudflare Pages, conecte o repositório em *Workers & Pages > Create > Pages* com build command vazio e pasta de saída `/`. Esse caminho não usa o workflow.

## 2. Ajustar o app da TV (plano B, ≈ 10 min)

1. Abra `tv-app/index.html` e troque `https://SEU-USUARIO.github.io/SEU-REPO/` pela URL do passo 1.
2. Avise o Claude da URL final, para ele ajustar o que faltar.

## 3. Preparar a TV (≈ 30 min)

1. Siga `docs/instalacao-the-frame.md`, do início até o passo 7 (navegador, tela cheia, desligamentos).
2. Anote o modelo exato da TV, pois o nome dos menus varia.

## 4. Teste de 24 h e de leitura (≈ 25 h, 15 min ativos)

1. Use `docs/checklist-legibilidade-3m.md` para medir a leitura a 3 m e o overscan.
2. Deixe o painel rodando e preencha `docs/checklist-teste-24h.md` nos horários indicados.
3. Se o navegador falhar, faça o plano B (`docs/instalacao-the-frame.md`, seção *Plano B*). Para isso você precisa de:
   - Uma conta Samsung e o **Tizen Studio** instalados no computador.
   - O **DUID** da TV, que você encontra no menu de informações da TV.
   - O modo desenvolvedor ativado na TV (sequência 12345 em *Apps*).

## 5. Pendências que o Claude não pode resolver

- **Arquivo `js/render.js` não está no projeto.** O `index.html` carrega esse arquivo, e `js/app.js` chama `DASH.render.all`. Sem ele o painel fica em branco. Essa é a fase 3 do roteiro. Diga ao Claude se quer que ele escreva essa parte agora.
- O CSV do Google Sheets (`dataUrl` em `js/config.js`) ainda não foi preenchido, então o painel mostra só os dados de exemplo.
