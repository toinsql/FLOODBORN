# Servidor do FLOODBORN

O `servidor.jar` cuida de tudo: instala, liga e, quando o pacote muda no GitHub, atualiza e liga de novo sozinho. Nada desta pasta vai para os jogadores.

## Ligar

1. Baixe o `servidor.jar` na [página de versões](https://github.com/toinsql/FLOODBORN/releases/latest) e ponha na pasta do servidor.
2. Com o Java 21, rode `java -jar servidor.jar` dentro dela. Na primeira vez ele baixa cerca de 1 GB.
3. Escreva `sim` quando ele pedir para aceitar o contrato do Minecraft.

**Já tem um servidor feito com o `montar_servidor.py`?** Desligue, ponha o `servidor.jar` na mesma pasta e use esse comando no lugar do `run.sh`. Mundo, ajustes e mods seus ficam.

**Em hospedagem com painel:** envie o `servidor.jar` e escolha esse arquivo como o JAR que o painel abre, com Java 21. O painel precisa deixar escolher o JAR. O `run.sh`, `run.bat` e as opções de NeoForge do painel ligam o servidor sem a atualização.

## O que acontece quando sai novidade

De minuto em minuto ele olha o GitHub, que leva até cinco minutos para mostrar uma versão nova. Se a novidade muda algo no servidor:

1. Baixa tudo com o servidor ainda ligado.
2. Avisa no chat e conta 2 minutos. Sem ninguém dentro, não espera.
3. Grava o mundo, fecha, troca os arquivos e liga de novo.

Mudança que só serve na tela (shader, menu) não reinicia o servidor. Se o servidor cair, ele liga de novo sozinho.

## No console

| Escreva | Para |
|---|---|
| `atualizar` | Procurar novidade agora |
| `reiniciar` | Reiniciar, com o mesmo aviso aos jogadores |
| `stop` | Desligar de vez |

O resto vai para o jogo, como sempre.

## Ajustes

| Onde | Valor | Para quê |
|---|---|---|
| `floodborn-servidor.properties`, `aviso_segundos` | 120 | Tempo de aviso antes de reiniciar |
| `floodborn-servidor.properties`, `conferir_minutos` | 1 | De quanto em quanto tempo procurar novidade |
| `user_jvm_args.txt`, `-Xmx` | conforme a máquina | Memória. Deixe 2 GB a menos que o plano; peça um plano de **6 GB** para cima |
| `server.properties`, `simulation-distance` | 6 | É o que mais pesa no servidor. 5 alivia mais |
| `server.properties`, `view-distance` | 10 | Quem joga no Batata usa 6 no próprio jogo, sem mudar isto |
| `server.properties`, `sync-chunk-writes` | false | Gravar o mundo não para o jogo |
| `config/servercore/config.yml` | do pacote | Quando o tique passa de 35 ms, atualiza menos pedaços do mapa e deixa nascer menos bicho, e volta sozinho. Vem do pacote: o que for mudado aqui é trocado na próxima versão |
| `config/calmaria-server.toml` | de fábrica | Navio parado dorme e volta sozinho. Nada para mexer |
| `config/sableseas-crew.toml`, `ship_limit` | de fábrica | Só baixe se houver navio demais: muda o jogo |

`/calmaria navios` mostra quem está dormindo e `/calmaria peso` mostra quanto a física gasta. O `/spark profiler` mostra o resto.

## No EnxadaHost

- O servidor tira do computador do jogador a parte do mundo (cerca de 30 ms por tique no notebook medido). O desenho continua todo lá.
- Mapa novo é o que mais pesa no servidor. Antes de abrir para todos, rode `/pirates preparar` com calma, com o servidor vazio.
- Se `/spark tps` passar de 40 ms com gente jogando, baixe `simulation-distance` de 6 para 5 antes de mexer em outra coisa.

## Bom saber

- **Tirar um mod do pacote apaga do mundo os blocos e itens dele**, também no servidor. O `servidor.jar` não faz cópia do mundo: guarde uma antes de tirar mod.
- Servidor só com os arquivos, sem ligar: `java -jar servidor.jar PASTA --so-montar`.
