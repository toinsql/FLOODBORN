#!/usr/bin/env bash
# Roda no checkout do WorldGen com uma instalação nova do atualizador.
set -euo pipefail
game="$PIRATES_MQDK_CLIENT_ROOT/leve"
mkdir -p "$game"/{tmp,floodborn,config/tpirateswg} "$PIRATES_MQDK_CLIENT_ROOT/agent"
bash tools/nuvem/preparar.sh
bash tools/nuvem/modelos.sh
# O Gradle já fornece WorldGen. Todos os demais JARs vêm da instalação sob prova.
rm "$game"/mods/tpirateswg-*.jar
cp -r run/config/tpirateswg/smp-structures "$game/config/tpirateswg/"
javac --add-exports=java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED -d "$PIRATES_MQDK_CLIENT_ROOT/agent" tools/PackClientQa.java
echo 'Premain-Class: PackClientQa' > "$PIRATES_MQDK_CLIENT_ROOT/agent.mf"
jar cfm "$PIRATES_MQDK_CLIENT_ROOT/qa-agent.jar" "$PIRATES_MQDK_CLIENT_ROOT/agent.mf" -C "$PIRATES_MQDK_CLIENT_ROOT/agent" .
echo 'medio 2' > "$game/floodborn/perfil.txt"
echo '{"pegadas":2,"nuvens":2}' > "$game/config/tpirateswg/graficos.json"
sed -i 's/earlyWindowControl = true/earlyWindowControl = false/' "$game/config/fml.toml"
echo '{"safetyScreenSeen":true,"pressureChoiceSeen":true,"lithostitchedScreenSeen":true}' > "$game/config/create_submarine_client_state.json"
sed -i 's/^renderDistance:.*/renderDistance:5/' "$game/options.txt"
printf '\npauseOnLostFocus:false\nmaxFps:45\nsimulationDistance:5\n' >> "$game/options.txt"
test -f "$game/shaderpacks/$PIRATES_SHADER_QA"
# java.util.Properties carrega os bytes como Latin-1.
python3 - "$game" <<'PY'
import os, sys, pathlib
pathlib.Path(sys.argv[1], 'config/iris.properties').write_text(
    'enableShaders=true\ndisableUpdateMessage=true\nshaderPack=' + os.environ['PIRATES_SHADER_QA'] + '\n', encoding='latin1')
PY
timeout 1200 xvfb-run -a -s "-screen 0 1280x720x24" bash gradlew runClientLite -Pneo_version=21.1.268 --console=plain >build/cliente.log 2>&1 || { tail -80 build/cliente.log; exit 1; }
grep -F 'file/Fluid & Foolish 1.0.1.zip' build/cliente.log >/dev/null
grep -E 'shader ativo true nuvens true malhas [1-9]' build/cliente.log
grep -E 'trilha [1-9][0-9]* pegadas' build/cliente.log
for shot in ceu pegadas giro perto nuvens itens contraste parede; do test -s "$game/screenshots/cena_fb_$shot.png"; done
if grep -Ei 'Failed to recompile vanilla shader|couldn.t load vanilla shader|source=SHADER COMPILER, type=ERROR|captura obstruida|Caught error loading resourcepacks|GL_INVALID|ShaderCompileException|disabling shaders|failed to load shaderpack|Zenith effects failed|stopped after an error' build/cliente.log; then exit 1; fi
java ../servidor/VerificaItens.java "$game/screenshots"
