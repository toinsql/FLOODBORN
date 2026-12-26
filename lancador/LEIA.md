# Launcher do FLOODBORN

Feito em Electron. Não usa o Prism: baixa o Java e o Minecraft da Mojang, roda o instalador oficial do NeoForge (a versão de `servidor/neoforge.txt`, que chega pelo manifesto) e chama o mesmo `atualizador.jar` para o pacote.

## Falta uma coisa: liberar "Entrar com a Microsoft"

A Microsoft exige que cada launcher tenha o próprio cadastro, em nome de quem o publica. É grátis e só você pode fazer:

1. Entre em [portal.azure.com](https://portal.azure.com) → *App registrations* → *New registration*.
2. Nome: `FLOODBORN Launcher`. Tipo de conta: **Personal Microsoft accounts only**.
3. *Redirect URI*: escolha **Mobile and desktop applications** e escreva `http://localhost`.
4. Copie o *Application (client) ID* para `clienteMicrosoft`, em `lancador/ajustes.json`. Ele não é segredo.
5. Peça a liberação do Minecraft para esse ID em [aka.ms/mce-reviewappid](https://aka.ms/mce-reviewappid). Até aprovarem, a Mojang recusa o login e o launcher explica isso na tela.

Enquanto isso, a entrada é pela conta do Prism ou do launcher do Minecraft que já esteja no computador.

## Contas

| De onde | O que acontece |
|---|---|
| Microsoft | Login no navegador. O launcher nunca vê a senha |
| Prism | Lê o `accounts.json` e renova o login com o mesmo cadastro que o criou. O arquivo do Prism não é alterado |
| Launcher do Minecraft | Lê quem está logado e confere na Mojang. As versões novas trancam a chave no cofre do Windows, e o launcher **não** abre esse cofre: a pessoa joga com o nome e a skin da conta, mas não entra em servidores que exigem login da Mojang. O do FLOODBORN não exige |
| Offline | Só depois de uma das três acima, uma vez |

As chaves ficam cifradas pelo sistema (`safeStorage`) e nunca chegam à tela.

## Skins

A escolhida vira `config/tpirateswg/pele.png` (e `pele_fina.txt` para braço fino), que o mod manda ao servidor. Se a pessoa trocar a skin dentro do jogo, o launcher percebe e guarda.

## Mexer

```
npm ci
npm run abrir      # abre daqui
npm run provar     # provas do núcleo
npm run pacote     # monta o instalador deste sistema em saida/
```

`FLOODBORN_PASTA` muda a pasta de tudo (bom para testar sem tocar na sua). `node prova/instalar.js PASTA --abrir Nome` instala e abre o jogo sem a tela.

**Publicar:** suba `version` no `package.json` e mande para a `main`. O GitHub prova no Windows e no Linux, monta e publica; quem já tem o launcher recebe sozinho.

**Diário de bordo:** é o `novidades.json`. Mudou na `main`, aparece para todos, sem versão nova.

| Pasta | O que tem |
|---|---|
| `nucleo/` | Baixar, Java, jogo, pacote, contas, skins e mudança do Prism |
| `tela/` | A interface. `fundo.js` é o shader do menu do jogo |
| `construir/` | Como foram feitos o letreiro, as skins e a letra |
