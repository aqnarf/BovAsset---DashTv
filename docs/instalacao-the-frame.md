# Instalação na Samsung The Frame

Pré-requisito: a URL do painel já publicada e funcionando no celular (ver `GUIA-DIOGO.md`).

## Caminho principal: navegador da TV

1. **Conferir a URL no celular.** Abra a URL e confirme que o painel carrega e alterna as telas.
2. **Na TV, abra o Samsung Internet** (ícone na tela inicial ou em Aplicativos).
3. **Digite a URL** com o controle ou pelo teclado virtual.
4. **Salve como página inicial ou favorito.** Assim a TV abre o painel sozinha ao ligar.
5. **Entre em tela cheia.** Há duas formas:
   - **Pelo painel (recomendado):** aperte o **botão verde** do controle (ou o botão **⛶ Tela cheia** no rodapé, com o foco nele e OK). O painel pede a tela cheia ao navegador. Para sair, aperte de novo.
   - **Pelo navegador:** abra o menu do Samsung Browser (botão **⋮** ou **☰** no canto da barra, conforme a versão) e procure **Tela cheia** ou **Full screen**. Se o menu não tiver a opção, use o botão do painel.
   - O nome exato dos menus varia com a versão do navegador. Se não achar, anote a versão e me avise.
6. **Desligue o que apaga a tela.** Em *Configurações > Geral > Gerenciador do sistema* (o nome varia por modelo):
   - Desative o **desligamento automático** (Auto Power Off / Desligamento automático).
   - Desative a **economia de energia** (Eco Solution / Economia de energia). Se houver brilho automático, desative também.
   - Desative o **modo de espera por inatividade**, se o modelo tiver a opção.
7. **Confira os sensores.** Em *Configurações > Geral > Gerenciador do sistema* ou *Configurações > Geral > Sensor de movimento / luz*, deixe o sensor de movimento e de luz em modo que não apague a tela sozinho. Com o modo **Arte** e o sensor de luz desligados, a tela fica sempre acesa.
8. **Deixe rodando.** Vá para o item *Teste de 24 h* em `docs/checklist-teste-24h.md`.

## Pontos de atenção

- A tela de **Arte** (Art Mode) substitui o painel. Não use: ele tira o navegador da frente. Mantenha a TV na tela do navegador.
- **Não use a tela inicial da TV como fundo.** Se o navegador for fechado, use o Plano B.
- Com **ajuste de tela** da TV (modo Filme, modo Dinâmico), o contraste pode mudar. Use modo *Padrão* ou *Filme* e teste com a tela de leitura a 3 m.
- Se o navegador fechar sozinho depois de horas, registre no checklist de 24 h e passe para o Plano B.

## Plano B: app Tizen mínimo

Use se o navegador cair, fechar ou não mantiver tela cheia durante o teste de 24 h.

O app é uma página que só abre a URL do painel (`tv-app/`). Como roda como app da TV, ele ocupa a tela inteira, sem barra do navegador, então não precisa do passo de tela cheia. Ele precisa ser instalado pelo modo desenvolvedor, porque não está na loja da Samsung.

### Passo 1: preparar a URL no app

1. Abra `tv-app/index.html`.
2. Troque `https://SEU-USUARIO.github.io/SEU-REPO/` pela URL publicada.

### Passo 2: instalar o Tizen Studio no computador

1. Baixe o **Tizen Studio** (com o *Certificate Manager* e o *CLI*) no site da Samsung Developers.
2. Crie uma conta Samsung (a mesma usada na TV é aceita) e gere um certificado de **autor** e de **distribuidor**. O certificado de distribuidor precisa do **DUID** da TV (ver passo 3).

### Passo 3: ativar o modo desenvolvedor na TV

1. Na TV, abra **Apps** e digite a sequência **12345** no controle. Ative o **Modo Desenvolvedor**.
2. Informe o **IP do computador** (o mesmo da rede Wi-Fi) no campo de IP do servidor.
3. Reinicie a TV quando solicitado.
4. Pegue o **DUID** da TV em *Configurações > Suporte > Informações do contato* (ou ajuda equivalente), e registre no certificado de distribuidor.

### Passo 4: empacotar e instalar

No terminal do computador, dentro da pasta `tv-app/` (ou com o projeto do Tizen Studio):

```bash
# Empacota o app em .wgt (usa o certificado criado no Tizen Studio)
tizen package -t wgt -s NOME_DO_PERFIL -- tv-app

# Conecta na TV pelo IP e instala
sdb connect IP_DA_TV
tizen install -n tv-app/DashBov01.wgt -t <nome-da-TV>
```

Se `tizen` não for reconhecido, use o caminho de instalação do Tizen Studio (pasta `tools/ide/bin`).

### Passo 5: abrir o app

1. Na TV, abra **Apps > Meus apps** (ou *Aplicativos do usuário*) e abra **Dash BovCapital**.
2. Confira se o painel carrega. Se a tela ficar em "Sem conexão", o app tenta de novo a cada 30 s.
3. Para mantê-lo na frente, deixe-o como último app aberto e desligue o desligamento automático (passo 6 da instalação principal).

### Se o `config.xml` não instalar

- Mude `required_version` para `6.0` ou `4.0`, conforme o erro do Tizen Studio informar.
- Confirme que `icon.png` está na mesma pasta que `config.xml`.
- O campo `id` do `config.xml` pode ser qualquer URL; se der conflito, troque por outra.

## Fontes oficiais

- Samsung Developers: https://developer.samsung.com/smarttv/develop/
- Tizen Studio (download e CLI): https://developer.tizen.org/development/tizen-studio/download
