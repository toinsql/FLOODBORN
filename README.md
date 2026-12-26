# FLOODBORN: A Nova Era dos Piratas

Modpack de Minecraft 1.21.1 (NeoForge). O jogo se atualiza sozinho antes de abrir.

## Jogar

**No Prism Launcher (recomendado)**

1. Baixe o `FLOODBORN-prism.zip` na [página de versões](https://github.com/toinsql/FLOODBORN/releases/latest).
2. No Prism, clique em *Adicionar instância* → *Importar* e escolha o arquivo.
3. Clique em *Iniciar*. Na primeira vez ele baixa o pacote inteiro (cerca de 1 GB); depois, só o que mudar.

A memória do jogo se ajusta sozinha ao computador: 3 GB num notebook de 8 GB, até 6 GB em quem tem 16 ou mais.

**Notebook fraco**

Na primeira abertura o jogo olha a memória e o vídeo e escolhe um conjunto: *Batata*, *Leve*, *Médio* ou *Bonito*. O Batata é o do notebook de 8 GB sem placa de vídeo. Para trocar: *Opções*, botão *Desempenho*. Para mexer em cada coisa (nuvens, mar, velas, cordas, espuma): *Opções*, botão *Gráficos do mod*.

Ajuda bastante: jogar com o carregador na tomada, fechar o navegador e ter dois pentes de memória em vez de um.

**Em outro lançador**

1. Instale o NeoForge `21.1.268` para a 1.21.1 com o Java 21.
2. Baixe o `atualizador.jar` na página de versões e coloque dentro da pasta `floodborn` da pasta do jogo.
3. Na pasta do jogo, rode `java -jar floodborn/atualizador.jar .` e espere terminar.
4. Abra o jogo. Quando sair novidade, o menu avisa, baixa e pede para reabrir.

## Cuidar do pacote

Tudo o que chega à `main` vai para todos os jogadores na próxima vez que abrirem o jogo.

| Quero | Faço |
|---|---|
| Mudar um ajuste | Coloco o arquivo em `arquivos/`, no mesmo caminho da pasta do jogo |
| Pôr um mod pelo site do GitHub | Acrescento uma linha em `downloads.tsv` com o endereço oficial |
| Tirar um mod | Apago a linha dele em `downloads.tsv` |
| Pôr um navio no porto | No jogo, como administrador, `/floodborn navios` e arrasto o `.nbt` para a janela |
| Pôr o endereço do servidor | Escrevo em `arquivos/config/tpirateswg/floodborn.json`, no campo `servidor` |

O `manifesto.txt` é refeito sozinho a cada mudança. Quem já tem o pacote recebe só a diferença. Mods e ajustes que a pessoa colocou por conta própria não são tocados, e as preferências (`options.txt`, shaders, voz) só entram na primeira vez.

Para provar uma versão num computador só, antes de todo mundo receber: `python3 teste.py` explica o canal de teste.

Para montar o servidor, veja [servidor/LEIA.md](servidor/LEIA.md).

Quem trabalha no projeto usa `tools/fb_pacote.py`, que lê a instância do Prism e refaz a lista inteira.

## De quem é o quê

Os mods de outras pessoas são baixados das páginas oficiais, no Modrinth e no CurseForge. Aqui ficam só os mods do projeto e dois com licença MIT, listados em [CREDITOS.md](CREDITOS.md).
