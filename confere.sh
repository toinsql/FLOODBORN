#!/usr/bin/env bash
set -uo pipefail
R=$PWD; J=$R/jogador; S=$R/srv; LAR=$R/lar
U=https://raw.githubusercontent.com/toinsql/FLOODBORN/antes-do-zenith/manifesto.txt
atualiza() { mkdir -p $1/floodborn; [ -f $1/floodborn/atualizador.jar ] || curl -sL https://github.com/toinsql/FLOODBORN/releases/download/arquivos/atualizador.jar -o $1/floodborn/atualizador.jar
  if [ $2 = velho ]; then echo $U > $1/floodborn/manifesto_url.txt; else rm -f $1/floodborn/manifesto_url.txt; fi
  java -Djava.awt.headless=true -jar $1/floodborn/atualizador.jar $1 2>&1 | tail -1; echo "$(basename $1): $(cat $1/floodborn/versao.txt), $(ls $1/mods | wc -l) mods"; }
atualiza $R/antigo velho; ls antigo/mods | sort > a; cp -r antigo jogador; atualiza $J novo; ls jogador/mods | sort > b; echo "TROCA:"; diff a b
sha512sum jogador/mods/tpirateswg* jogador/mods/Toin* jogador/mods/fighting* jogador/mods/zenith* | cut -c1-10,129-
python3 abrir.py instala $LAR | tail -1
mkdir -p $S; (cd $S; java -jar $LAR/instalador.jar --installServer . > ../inst.log 2>&1)
so_cliente() { (cd $S/mods; rm -f Controlling* appleskin* bettercombat-punchy* chat_heads* cinematic-delight* emiffect* iris* nowheel* punchy* sodium* sounds-* visualhealth* ModpackUtils* mcqoy*); }
liga() { # nome
  LOG=$R/srv_$1.log; rm -f $R/fifo; mkfifo $R/fifo
  (cd $S && exec timeout 2400 java @user_jvm_args.txt @libraries/net/neoforged/neoforge/21.1.268/unix_args.txt nogui < ../fifo > $LOG 2>&1) & SP=$!; exec 3> $R/fifo
  for i in $(seq 1 200); do grep -aq 'For help, type' $LOG && break; kill -0 $SP 2>/dev/null || break; sleep 3; done
  echo "SERVIDOR $1: $(grep -a 'Done (' $LOG | cut -c1-160 | head -1)"; grep -aq 'For help, type' $LOG; }
desliga() { echo "save-all flush" >&3; sleep 8; echo stop >&3; for i in $(seq 1 40); do kill -0 $SP 2>/dev/null || break; sleep 2; done; exec 3>&-; kill $SP 2>/dev/null; wait $SP 2>/dev/null; echo "erros do servidor:"; grep -aE '/(ERROR|FATAL)\]' $LOG | sed 's/^\[[^]]*\] //' | cut -c1-220 | sort | uniq -c | sort -rn | head -14; }
entra() { # rotulo pasta segundos
  G=$2; mkdir -p $G; sed -i '/earlyWindowControl/d' $G/config/fml.toml; sed -i '1i earlyWindowControl = false' $G/config/fml.toml
  sed -i '/^renderDistance/d' $G/options.txt; printf 'renderDistance:5\nsimulationDistance:5\nmaxFps:15\nenableVsync:false\npauseOnLostFocus:false\nsoundCategory_master:0.0\n' >> $G/options.txt
  printf 'conecta localhost:25577\nespera 900\ntela\nfoto %s1\nespera 60\n%s\n' $1 "$4" > ord_$1.txt
  timeout $3 xvfb-run -a -s "-screen 0 1280x720x24" python3 abrir.py joga $LAR $G 4g -Dtpirateswg.roteiro=$R/ord_$1.txt > cli_$1.log 2>&1
  echo "CLIENTE $1:"; grep -aE 'ROTEIRO|onnect|ismatch|egistr.*(miss|sync)|OutOfMemory|crash' cli_$1.log | cut -c1-420 | awk '!v[substr($0,30)]++' | tail -30
  echo "NO SERVIDOR:"; grep -aE 'Dev|onnect' $LOG | cut -c1-300 | tail -12; mkdir -p fotos; for f in $G/screenshots/*.png; do [ -f $f ] && convert $f -resize 640x -quality 60 fotos/$1_$(basename $f .png).jpg && rm $f; done; }
rm -rf $S/mods $S/config; cp -rl antigo/mods $S/mods; cp -r antigo/config $S/config; so_cliente
echo eula=true > $S/eula.txt; echo "-Xms1g -Xmx4g -XX:+UseG1GC" > $S/user_jvm_args.txt
printf 'level-type=tpirateswg\\:smp\nlevel-seed=20261224\nview-distance=6\nsimulation-distance=5\nonline-mode=false\nallow-flight=true\nsync-chunk-writes=false\nserver-port=25577\nmax-tick-time=-1\n' > $S/server.properties
echo "== 1. servidor no pacote anterior, jogador ja atualizado"; liga velho && entra novo_no_velho $J 900 "$(printf 'espera 40\nsai\n')"; desliga
echo "== 2. so os quatro arquivos trocados no servidor, mesmo mundo"
rm -f $S/mods/Toin-Pirate-Sable-Seas-* $S/mods/fighting-arts-* $S/mods/tpirateswg-*; for n in Toin-Pirate-Sable-Seas- fighting-arts- tpirateswg- zenith-bosses-; do cp jogador/mods/$n* $S/mods/; done
liga novo && entra novo_no_novo $J 1000 "$(printf 'dentro\nsenha marmarmar1\nespera 200\neu\nespera 100\nfoto novo2\ntela\nespera 40\nsai\n')"
echo "== 3. jogador sem atualizar no servidor novo"; [ -n "$SP" ] && kill -0 $SP 2>/dev/null && entra velho_no_novo $R/antigo 900 "$(printf 'espera 40\nsai\n')"; desliga
for f in fotos/*.jpg; do echo "FOTO $f"; base64 -w 200 $f; echo "FIMFOTO"; done
