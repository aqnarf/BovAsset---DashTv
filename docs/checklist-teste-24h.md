# Checklist: teste de 24 horas na The Frame

Objetivo: provar que o painel roda sozinho por um dia sem travar, dormir ou apagar.

**Antes de começar**
- [ ] URL publicada e abrindo no celular
- [ ] Desligamento automático e economia de energia desativados (ver `instalacao-the-frame.md`, passo 6)
- [ ] Sensores de movimento e luz configurados
- [ ] Painel em tela cheia no navegador da TV
- [ ] Anote a hora de início: ____:____ do dia ____/____

**Verificações**

| Horário | Painel alternando telas? | Rodapé com hora atual? | Dados atualizados (hora do rodapé mudou)? | TV acesa? | Observações |
|---|---|---|---|---|---|
| +1 h | | | | | |
| +4 h | | | | | |
| +8 h | | | | | |
| +12 h | | | | | |
| +16 h | | | | | |
| +20 h | | | | | |
| +24 h | | | | | |

**Eventos que você deve observar**
- [ ] Reload diário às 04:00 aconteceu e o painel voltou sozinho (o rodapé mostra a hora nova)
- [ ] Desconecte o Wi-Fi por 5 min: o rodapé mostra "sem conexão" e o último valor continua na tela
- [ ] Reconecte o Wi-Fi: o painel volta a atualizar sem intervenção
- [ ] Apertar setas do controle pausa e troca a tela; sem input por 45 s, volta ao idle
- [ ] Botão verde (ou F) entra e sai da tela cheia; o botão **⛶ Tela cheia** do rodapé faz o mesmo com OK
- [ ] Nenhuma tela em branco ou cortada nas bordas

**Critério de aprovação**
- [ ] Os 24 h completos sem intervenção manual
- [ ] A TV continuou acesa e na tela do navegador durante o teste

**Se reprovar**
- Navegador fechou ou saiu da tela cheia: teste o Plano B (`tv-app/`).
- Painel travou (tela congelada e rodapé sem mudar): anote o horário, tire foto e registre o ocorrido. Confira também se o reload diário ocorreu.
- TV apagou: confira de novo o modo Eco, a economia de energia e o sensor de movimento.
