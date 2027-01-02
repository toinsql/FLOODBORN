# Launcher do FLOODBORN

Feito em Electron. Não usa o Prism: baixa o Java e o Minecraft da Mojang, roda o instalador oficial do NeoForge (a versão de `servidor/neoforge.txt`, que chega pelo manifesto) e chama o mesmo `atualizador.jar` para o pacote.

## O cadastro na Microsoft

"Entrar com a Microsoft" usa o cadastro `FLOODBORN Launcher`, feito em [portal.azure.com](https://portal.azure.com) → *App registrations*. O *Application (client) ID* dele está em `lancador/ajustes.json` e não é segredo. O *Directory (tenant) ID*, da mesma página, não serve.

- Tipo de conta: **Personal Microsoft accounts only**.
- *Authentication*: `http://localhost` em **Mobile and desktop applications**.
- O Minecraft só aceita o login depois que a Mojang libera esse ID, pedido em [aka.ms/mce-reviewappid](https://aka.ms/mce-reviewappid). Até lá, o launcher explica isso na tela, e dá para criar um pirata offline ou usar a conta do Prism ou do launcher do Minecraft que já esteja no computador. Quando liberarem, passa a funcionar sem versão nova.

## Contas

| De onde | O que acontece |
|---|---|
| Microsoft | Login no navegador. O launcher nunca vê a senha |
| Prism | Lê o `accounts.json` e renova o login com o mesmo cadastro que o criou. O arquivo do Prism não é alterado |
| Launcher do Minecraft | Lê quem está logado e confere na Mojang. As versões novas trancam a chave no cofre do Windows, e o launcher **não** abre esse cofre: a pessoa joga com o nome e a skin da conta, mas não entra em servidores que exigem login da Mojang. O do FLOODBORN não exige |
| Offline | Disponível desde a primeira abertura. O jogador escolhe nome e skin sem login. O UUID depende do nome, inclusive das maiúsculas e minúsculas |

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
| `nucleo/` | Baixar, Java, jogo, pacote, contas, skins, mudança do Prism e relatório de desempenho |
| `tela/` | A interface. `fundo.js` é o shader do menu do jogo |
| `construir/` | Como foram feitas a rosa dos ventos, as skins e a letra. O título (`tela/arte/logo.png`) é do autor, feito no [Minecraft Title Generator](https://mctitlegenerator.com) |
