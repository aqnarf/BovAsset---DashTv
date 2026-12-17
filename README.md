# Publicação e instalação na The Frame

Arquivos de apoio das fases 6 e 7 do roteiro. A parte que só você faz está em `GUIA-DIOGO.md`.

| Arquivo | Para que serve |
|---|---|
| `GUIA-DIOGO.md` | Passos que dependem da sua conta e da sua TV |
| `.github/workflows/pages.yml` | Publica o site no GitHub Pages a cada push na `main` |
| `docs/instalacao-the-frame.md` | Instalação pelo navegador Samsung Internet e plano B em Tizen |
| `docs/checklist-teste-24h.md` | Teste de 24 h com a TV ligada |
| `docs/checklist-legibilidade-3m.md` | Leitura a 3 m e margens (overscan) |
| `tv-app/` | App Tizen mínimo (plano B) que só abre a URL do painel |

Pendências no código do painel: falta `js/render.js` (ver `GUIA-DIOGO.md`, item 5).

## Versões no mesmo link

| TV | Link |
|---|---|
| Recepção (clientes e investidores) | `https://aqnarf.github.io/BovAsset---DashTv/` |
| Equipe de assessores (interna) | `https://aqnarf.github.io/BovAsset---DashTv/?modo=assessores` |
| Nova versão do Figma (Performance institucional) | `https://aqnarf.github.io/BovAsset---DashTv/?modo=institucional` |

Todas leem a mesma planilha (a versão institucional usa as mesmas abas da recepção; a dos assessores, as suas). Detalhes em `docs/fonte-de-dados.md`. No app Tizen (plano B), troque `DASH_URL` em `tv-app/index.html` pelo link da versão daquela TV.
