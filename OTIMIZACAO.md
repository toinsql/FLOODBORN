# Otimização: mínimo de 30 quadros

01/01/2027. PC do pedido: i5-1334U, Intel UHD, 8 GB, 1920x991, 3.000 MB para o jogo, sem shader.

## O que pesava

1. **Processador, mais que o vídeo.** O desenho do Batata já era enxuto, cerca de 110 chamadas por quadro. O notebook divide o mesmo processador entre o jogo, o servidor do mundo local, o mapa novo e o próprio Java.
2. **Os primeiros minutos.** O Java compila o pacote enquanto a pessoa joga, e isso toma metade do processador. Encurta, mas não some.
3. **Memória.** A limpeza parava o jogo por até 0,26 s e tomava até 31% do tempo em segundo plano.
4. **Mar.** A rebentação (Sable Seas) era remontada em todo quadro.
5. **Ajudas que demoravam.** As reduções automáticas contavam quadros: quanto mais lento o jogo, mais tarde elas chegavam.
6. **Mapa novo parava o servidor inteiro.** Quem avançava mais rápido que a criação do mapa fazia todos esperarem. Num servidor com gente, a trava seria de todo mundo.

## O que mudou

| Parte | Mudança |
|---|---|
| tpirateswg | Opção **Mínimo de 30 quadros**, em quatro degraus. Não grava nada e volta sozinha |
| tpirateswg | Guarda de desempenho e resolução automática reagem por tempo |
| tpirateswg | Médio: visão 10 para 8, simulação 6 para 5, resolução 1 para 0,85, espuma com volume 2 para 1. Só para quem não tinha mexido |
| tpirateswg | Conserto de uma queda rara na abertura, causada pelo Architectury |
| Sable Seas 0.15.0 | Rebentação guardada e repetida por 1 ou 2 quadros quando o jogo está lento |
| Java | Limpeza de memória mais curta. O atualizador troca os argumentos de quem está com os de fábrica |
| tpirateswg e ServerCore | Mapa que ainda não nasceu não para mais o servidor: quem chega primeiro espera um instante parado |
| ServerCore | Alivia o servidor quando o tique passa de 35 ms e procura lugar para bicho com menos frequência |
| Sound Physics | Metade dos raios e das rebatidas |

Fighting Arts e Zenith foram medidos parados: perto de 1,5% ou menos. Não foram alterados.

## Medidas

Pacote inteiro, mundo novo, antes e depois ao mesmo tempo, 2 núcleos para cada. **Sem desenhar na tela**: mostram só o ganho do processador e não valem como quadros do PC do pedido. Cada linha é uma rodada única.

| Cena | Antes | Depois |
|---|---|---|
| Batata, praia, 2º trecho de 15 s | 23 | 36 |
| Batata, praia, 3º trecho | 49 | 77 |
| Batata, praia, 4º trecho | 76 | 114 |
| Médio, praia, 2º trecho | 4,6 | 4,9 |
| Médio, praia, 3º trecho | 13 | 30 |
| Médio, praia, 4º trecho | 10 | 49 |
| Servidor parado, 60 s voando sobre mapa novo | 12 vezes, pior 11,4 s | nenhuma |
| Limpeza de memória, pior pausa do Remark | 185 a 265 ms | 7 a 21 ms |

## Segunda rodada: Batata ainda mais leve (02/01/2027)

O mesmo notebook ficou entre 12 e 23 quadros no Batata, em 1280x649. Pelos números do vídeo, quem segurava o jogo era o processador: desenho e servidor do mundo local estavam lentos juntos.

| Parte | Mudança no Batata |
|---|---|
| tpirateswg, nuvens | **Quadradas e lisas**, como as do jogo, numa folha só. Seguem o clima do lugar: ar úmido tem mais nuvens, chuva fecha o céu, temporal escurece. Pegam a cor do pôr do sol |
| tpirateswg, painel | Barra de itens, vida e textos redesenhados 9 vezes por segundo. Opção **Painel do jogo** |
| tpirateswg, braços | Braços do próprio jogo no lugar dos animados do Punchy. Opção **Braços na primeira pessoa** |
| tpirateswg, pesca | Ponto de pesca sem peixes de sombra e com anéis mais simples |
| Sable Seas 0.16.0 | Rebentação simples: menos pontos, sem areia molhada, malha guardada por até 0,125 s. Menos fitas de vento |
| Sable Seas 0.16.0 | Servidor confere a costa em volta do jogador em menos mapas por tique. Vale para todos |
| ServerCore | Bichos do mar tentam nascer uma vez a cada 10 a 20 tiques, não em todo tique. O limite deles não mudou. Vale para todos |

Quem está no Batata recebe tudo ao atualizar. Quem mexeu nas opções do jogo recebe só as mudanças do Batata do mod. Leve, Médio e Bonito continuam com a mesma aparência.

**Relatório de desempenho.** Abaixo de 30 quadros por uns 15 s, o jogo grava em `floodborn/desempenho.txt` o que está ocupando o processador. Fica só no PC da pessoa.

Mesma cena, praia à noite, processador limitado a 1,5 núcleo, **sem desenhar na tela**, uma rodada de cada. Não valem como quadros do notebook.

| Medida | Publicada | Nova |
|---|---|---|
| Trabalho do desenho por quadro | 4,94 ms | 2,85 ms |
| Quadros | 135 | 218 |
| Servidor por tique | 18,5 ms | 19,0 ms |

O servidor não ficou mais rápido nessa cena.

## O que falta provar

- Quadros por segundo no notebook de verdade. Aqui não há placa Intel.
- Teleporte muito longe: em seis, ainda houve uma parada de 4,8 s.
- Batalha, navio grande e servidor com muita gente, com esta versão.

## Código

Os JARs saíram de `codigo/tpirateswg-minimo30.patch` (sobre `e48d3c1`) e `codigo/sable-seas-0.16.0.patch` (sobre `b9d5e40`). O `tpirateswg` leva também a pasta `smp-structures`, igual à do JAR publicado.
