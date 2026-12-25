# Servidor do FLOODBORN

Nada desta pasta vai para os jogadores.

## Montar ou atualizar

```
python3 montar_servidor.py pasta-do-servidor
```

Baixa os mesmos mods dos jogadores, tira os 16 que só servem na tela, instala o NeoForge e escreve `server.properties` e os argumentos do Java. Rodando de novo, baixa só o que mudou e não mexe no mundo nem nos ajustes que já existem.

Host que não deixa rodar Python: monte no seu computador e envie a pasta.

## Tamanho do plano

O processo ocupa perto de 1 GB além do que o Java recebe. Peça um plano de **6 GB** para cima e deixe o Java com 2 GB a menos que o plano: `--memoria 4096`.

## O que pesa e onde se mexe

| Onde | Valor | Para quê |
|---|---|---|
| `server.properties`, `simulation-distance` | 6 | É o que mais pesa no servidor. 5 alivia mais |
| `server.properties`, `view-distance` | 10 | Quem joga no Batata usa 6 no próprio jogo, sem mudar isto |
| `server.properties`, `sync-chunk-writes` | false | Gravar o mundo não para o jogo |
| `config/calmaria-server.toml` | de fábrica | Navio parado dorme e volta sozinho. Nada para mexer |
| `config/sableseas-crew.toml`, `ship_limit` | de fábrica | Só baixe se houver navio demais: muda o jogo |

`/calmaria navios` mostra quem está dormindo e `/calmaria peso` mostra quanto a física gasta. O `/spark profiler` mostra o resto.
