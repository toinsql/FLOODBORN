#!/usr/bin/env bash
# servidor.sh velho|novo : abre o servidor dedicado com o pacote inteiro, manda comandos pelo console e fecha.
# velho = pacote publicado, mundo novo com um bloco de cada do Sable Seas; novo = os JARs novos em cima do mundo que estiver em srv/world.
set -uo pipefail
MODO=$1; S=$PWD/srv; mkdir -p $S; [ -f inst.jar ] || cp $LAR/instalador.jar inst.jar
[ -d $S/libraries ] || (cd $S && java -jar ../inst.jar --installServer . > ../inst.log 2>&1)
rm -rf $S/mods $S/config; cp -rl $P/mods $S/mods; cp -r $P/config $S/config
cd $S/mods; rm -f Controlling* appleskin* bettercombat-punchy* chat_heads* cinematic-delight* emiffect* iris* nowheel* punchy* sodium* sounds-* visualhealth* ModpackUtils* mcqoy*; cd ../..
echo eula=true > $S/eula.txt
printf 'level-type=tpirateswg\\:smp\nlevel-seed=20261224\nview-distance=6\nsimulation-distance=5\nonline-mode=false\nallow-flight=true\nsync-chunk-writes=false\nserver-port=25577\nmax-tick-time=-1\n' > $S/server.properties
echo "-Xms1g -Xmx4g -XX:+UseG1GC" > $S/user_jvm_args.txt
rm -f fifo; mkfifo fifo; log=srv_$MODO.log
(cd $S && timeout 1500 java @user_jvm_args.txt @libraries/net/neoforged/neoforge/21.1.268/unix_args.txt nogui < ../fifo > ../$log 2>&1) & PID=$!
exec 3> fifo
for i in $(seq 1 200); do grep -aq 'For help, type' $log && break; kill -0 $PID 2>/dev/null || break; sleep 4; done
if grep -aq 'For help, type' $log; then
  c() { echo "$1" >&3; sleep ${2:-0.3}; }
  c "forceload add 600 0 640 0" 20
  i=0
  for b in $(unzip -Z1 fb_velho.jar 2>/dev/null | sed -n 's#assets/sableseas/blockstates/\(.*\).json#\1#p'); do x=$((600 + (i % 16) * 2)); z=$(((i / 16) * 2)); [ $MODO = velho ] && c "setblock $x 200 $z sableseas:$b"; c "execute if block $x 200 $z sableseas:$b run say TEM $b"; i=$((i+1)); done
  c "data get storage tpirateswg:x"; c "neoforge tps" 1; c "save-all flush" 20; c stop
  for i in $(seq 1 30); do kill -0 $PID 2>/dev/null || break; sleep 3; done
fi
exec 3>&-; kill $PID 2>/dev/null; wait $PID 2>/dev/null
echo "$(date +%T) servidor $MODO: aberto $(grep -ac 'For help, type' $log) tem $(grep -ac '\] TEM ' $log) de ${i:-0}" >> $SAIDA/estado.txt
grep -aE 'ERROR|FATAL|Exception|TEM |Done \(|issing|TPS|nknown' $log | cut -c1-400 | awk '!v[substr($0,30)]++' | head -400 > $SAIDA/srv_$MODO.txt; cp $S/crash-reports/*.txt $SAIDA/ 2>/dev/null
