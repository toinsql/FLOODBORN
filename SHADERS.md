# FLOODBORN com Iris

Correções provadas no ramo `qa-shaders-floodborn`, de onde vêm três JARs do `downloads.tsv`: não apagar esse ramo. O cliente usa Minecraft 1.21.1, NeoForge 21.1.268 e Java 21. A instalação é feita pelo atualizador do FLOODBORN. Use uma instância separada para não trocar configurações ou versões em mundos existentes. Escolha um shader de cada vez no menu do Iris.

| Pacote | Arquivo testado | ID de água | Perfil no ensaio de gigantes |
| --- | --- | --- | --- |
| Super Duper Vanilla 1.3.9.h2 | superDuperVanilla.zip | 11102 | POTATO |
| Kappa 5.3 | Kappa_v5.3.zip | 10001 | Low |
| E-LITE 5.2 | §lE-LITE shaders 5.2.zip | 10008 | no_effects |
| Photon 1.4 | photon_v1.4.zip | 10001 | low |
| Complementary Unbound r5.10.1 | ComplementaryUnbound_r5.10.1.zip | 32000 | POTATO |
| Complementary Reimagined r5.10.1 | ComplementaryReimagined_r5.10.1.zip | 32000 | POTATO |

As versões foram selecionadas no Modrinth para Iris em 1.21.1. Os hashes estão em [downloads.tsv](downloads.tsv). O cliente completo usa as configurações iniciais do pacote. Os perfis da última coluna reduzem o custo do ensaio naval em renderização por software.

## Configuração

- Deixe a resolução interna do Kappa em 100% (`ResolutionScale=1.0`). Com escala reduzida, a profundidade usada pelos efeitos após a composição pode ocupar só parte da tela.
- No Photon, `SH_SKYLIGHT=false` evita uma falha de compilação em dispositivos com 32 KiB de memória compartilhada por grupo de trabalho.
- Para usar as nuvens do FLOODBORN, deixe as nuvens habilitadas no menu gráfico do mod. O mod salva as opções do shader em `nuvens.json` antes de desligar as camadas concorrentes. Ao desativar as nuvens do mod, o shader ativo pode recuperar seus valores. Aguarde a recompilação.
- No Alex’s Caves o brilho de irradiação e a saturação de Sugar Rush vêm desligados. Essas duas preferências também afetam a partida sem shaders.
- O atualizador preserva preferências anteriores. Confira as opções acima se reaproveitar uma instalação.

## Provas no GitHub Actions

A [execução integrada](https://github.com/toinsql/FLOODBORN/actions/runs/53019526802) passou com os seis shaders no [manifesto testado](https://github.com/toinsql/FLOODBORN/blob/b73d80039aad52156f7f9c63397c419da42c32df/manifesto.txt). Foram 30 capturas do cliente completo, com pegadas, sombras e céu. O servidor iniciou no trabalho de Kappa. As cenas de combate e do oceano vêm dos ensaios especializados abaixo.

| Execução | Cobertura |
| --- | --- |
| [WorldGen](https://github.com/toinsql/ToinPiratesWorldGen/actions/runs/53019216335) | Trilha de botas, giro, aproximação, horizonte e vista lateral das nuvens nos seis pacotes. |
| [Fighting Arts](https://github.com/toinsql/fighting-arts-mod/actions/runs/52978182564) | Santoryu, Enxada, Matéria, Esgrima, Kung Fu e Highwood nos seis pacotes. |
| [Zenith](https://github.com/toinsql/zenith-bosses/actions/runs/52978177725) e [cenas adicionais](https://github.com/toinsql/zenith-bosses/actions/runs/52975223998) | 24 capturas por pacote e mais 44 por shader em Kappa e Photon. |
| [Sable Seas](https://github.com/toinsql/Toin-Pirate-Sable-Seas/actions/runs/53018102304) | Testes unitários, 11 chefes distribuídos entre os seis shaders, ataque, superfície, mergulho, carcaça e ossos. Seis filmes de água. |

O fluxo de integração instala o manifesto, confere os ZIPs e materiais, abre um mundo descartável e exige pegadas, malhas de nuvens e Iris ativo. O cliente Gradle usa o código do WorldGen fixado na automação e executa o construtor de produção de Fighting Arts. O trabalho de Kappa inclui a inicialização do servidor. Os testes gráficos usam Mesa llvmpipe e Xvfb. Eles não medem FPS de placas dedicadas nem cobrem cada combinação de ataque, hardware, clima e predefinição.

Ao atualizar os shaders, confira os IDs com `python servidor/shaders.py CAMINHO_DOS_SHADERPACKS`. Para a revisão visual, compare as imagens de ataque e repouso, incluindo a cor da pele fora das regiões emissivas. Confira também o horizonte, o contato da espuma com o casco e as marcas sob a sombra do jogador.

## E-LITE 5.2

O Modrinth publicou o 5.2 durante a auditoria. No 5.1.5, a Cipactra podia aparecer como uma silhueta preta. A versão 5.2 inicializa o componente especular mesmo quando o material está sem reflexo. A adaptação do Sable Seas só reconhece a expressão antiga e deixa o código corrigido intacto. As execuções específicas de [Fighting Arts](https://github.com/toinsql/fighting-arts-mod/actions/runs/53018557278) e [Zenith](https://github.com/toinsql/zenith-bosses/actions/runs/53018557953) substituem a coluna E-LITE das execuções anteriores.

## Escopo da verificação

A verificação de recursos cobre Calmaria, Fighting Arts, Pirate Maps, Reel and Ripple, Sable Seas, WorldGen e Zenith. Confere referências locais nos modelos, cabeçalhos e integridade das entradas PNG e a presença das fontes locais de vértice e fragmento. A validação de compilação ocorre no jogo. Não há uma cena individual de cada item ou entidade dos mods de terceiros.
