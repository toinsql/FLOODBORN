# FLOODBORN: A Nova Era dos Piratas

Modpack de Minecraft 1.21.1 (NeoForge). O jogo se atualiza sozinho antes de abrir.

## Jogar

**No launcher do FLOODBORN (recomendado)**

1. Baixe o `FLOODBORN-launcher.exe` na [página de versões](https://github.com/toinsql/FLOODBORN/releases/latest) (no Linux, o `.AppImage`).
2. Escolha *Criar pirata offline*, digite seu nome, selecione uma skin e clique em *Criar pirata*. Também dá para entrar com a Microsoft ou usar uma conta do Prism ou do launcher do Minecraft.
3. Clique em *Instalar*. Ele baixa o Java, o NeoForge e o pacote (cerca de 2 GB); depois, só o que mudar.

Para voltar ao mesmo personagem no servidor, use o mesmo nome, inclusive nas maiúsculas e minúsculas. Na aba *Skins*, você pode trocar de skin ou importar um PNG em *Abrir PNG*. Para criar outro personagem, abra o menu da conta e escolha *Criar pirata offline*. Quem jogava pelo Prism pode trazer mundos e ajustes com um clique.

O Windows pode avisar que não conhece o programa, porque ele não tem assinatura paga: *Mais informações* → *Executar assim mesmo*.

**No Prism Launcher**

1. Baixe o `FLOODBORN-prism.zip` na [página de versões](https://github.com/toinsql/FLOODBORN/releases/latest).
2. No Prism, clique em *Adicionar instância* → *Importar* e escolha o arquivo.
3. Clique em *Iniciar*. Na primeira vez ele baixa o pacote inteiro (cerca de 1 GB); depois, só o que mudar.

A memória do jogo se ajusta sozinha ao computador: 3 GB num notebook de 8 GB, até 6 GB em quem tem 16 ou mais.

**Notebook fraco**

Na primeira abertura o jogo olha a memória e o vídeo e escolhe um conjunto: *Batata*, *Leve*, *Médio* ou *Bonito*. O Batata é o do notebook de 8 GB sem placa de vídeo. Para trocar: *Opções*, botão *Desempenho*. Para mexer em cada coisa (nuvens, mar, velas, cordas, espuma): *Opções*, botão *Gráficos do mod*.

Se mesmo assim o jogo ficar abaixo de 30 quadros, a opção *Mínimo de 30 quadros* (na parte *Desempenho*) tira por um tempo o que mais pesa: espuma, fumaça, parte das nuvens e da vista ao longe. Ela não muda as suas escolhas e devolve tudo quando sobra folga.

Ajuda bastante: jogar com o carregador na tomada, fechar o navegador e ter dois pentes de memória em vez de um.

**Em outro lançador**

1. Instale o NeoForge `21.1.268` para a 1.21.1 com o Java 21.
2. Baixe o `atualizador.jar` na página de versões e coloque dentro da pasta `floodborn` da pasta do jogo.
3. Na pasta do jogo, rode `java -jar floodborn/atualizador.jar .` e espere terminar.
4. Abra o jogo.

**Quando sai novidade**

Antes de abrir, o jogo se atualiza (no Prism). Se a novidade sai com ele aberto, o menu baixa, conta 10 segundos, fecha, troca os arquivos e **abre de novo sozinho**. `Esc` deixa para depois. No launcher do FLOODBORN, no Prism e no lançador oficial a volta é automática; nos que não permitem, um aviso pede para abrir de novo.

## Cuidar do pacote

Nada chega aos jogadores sem prova: a cada mudança o GitHub baixa o pacote como um jogador, procura mod repetido ou faltando e liga um servidor de verdade. Passou, libera para todos em uns 3 minutos, e o servidor se atualiza sozinho. Não passou, você recebe um e-mail e todos continuam na versão de antes.

### Pelo site, até do celular

Aba [**Actions**](https://github.com/toinsql/FLOODBORN/actions/workflows/pacote.yml) → **Mexer no pacote** → **Run workflow**:

| Fazer | Em "qual" |
|---|---|
| adicionar ou trocar | O link da página do mod no Modrinth. O que ele precisar entra junto |
| remover | O nome do mod |
| atualizar | O nome do mod: vai para a versão mais nova |
| ver novidades | Nada. Lista o que tem versão mais nova |

Vários de uma vez: separe com vírgula. Espere um pedido terminar antes de mandar o próximo: o GitHub guarda só um na fila e descarta os outros.

Também servem o endereço direto do CurseForge (`mediafilez.forgecdn.net`) e o de um arquivo anexado a uma versão no GitHub. **Mod seu:** arraste o JAR na página da versão [`arquivos`](https://github.com/toinsql/FLOODBORN/releases/edit/arquivos), salve, copie o link dele e use *adicionar*.

### Pelo computador

Dois cliques em **`ATUALIZAR.bat`** abrem um menu com o mesmo, mais comparar com uma instância do Prism. Dá para arrastar JARs para cima dele. Precisa de [Python](https://www.python.org/downloads/), [git](https://git-scm.com) e [gh](https://cli.github.com).

### O resto

| Quero | Faço |
|---|---|
| Mudar um ajuste | Coloco o arquivo em `arquivos/`, no mesmo caminho da pasta do jogo |
| Pôr um navio no porto | No jogo, como administrador, `/floodborn navios` e arrasto o `.nbt` para a janela |
| Pôr o endereço do servidor | Escrevo em `arquivos/config/tpirateswg/floodborn.json`, no campo `servidor` |
| Provar num computador só | No `ATUALIZAR.bat`, *Publicar só para o canal de teste*. Ele mostra o que escrever em `floodborn/manifesto_url.txt`; apagar esse arquivo volta ao normal |
| Mexer no launcher | Pasta `lancador/`: veja [lancador/LEIA.md](lancador/LEIA.md) |
| Mexer no atualizador ou no servidor | Fontes em `atualizador/`; depois, `python3 atualizador/montar.py` |

O `manifesto.txt` é refeito sozinho. Quem já tem o pacote recebe só a diferença. Mods e ajustes que a pessoa colocou por conta própria não são tocados, e as preferências (`options.txt`, shaders, voz) só entram na primeira vez.

A contagem no menu fica no código do `tpirateswg` (repositório ToinPiratesWorldGen); a mudança está em `atualizador/mod-reinicio.patch`.

Trocar a versão do NeoForge ainda é manual nos jogadores: `servidor/neoforge.txt` muda só o servidor.

Para ter um servidor, veja [servidor/LEIA.md](servidor/LEIA.md).

## De quem é o quê

Os mods de outras pessoas são baixados das páginas oficiais, no Modrinth e no CurseForge. Aqui ficam só os mods do projeto e dois com licença MIT, listados em [CREDITOS.md](CREDITOS.md).
