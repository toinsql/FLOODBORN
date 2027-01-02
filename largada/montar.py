"""Refaz arquivos/mods/floodborn-largada-VERSAO.jar. Precisa do Java 21 (JDK) e da internet, para baixar o NeoForge contra o qual compila.

    python3 largada/montar.py [PASTA_DE_BIBLIOTECAS]
"""
import hashlib, pathlib, subprocess, sys, tempfile, urllib.request, zipfile
A = pathlib.Path(__file__).resolve().parent; VERSAO = '1.0.0'
CASAS = ('https://maven.neoforged.net/releases/', 'https://repo1.maven.org/maven2/')
# As mesmas bibliotecas do NeoForge em servidor/neoforge.txt.
PRECISA = {'modlauncher': 'cpw/mods/modlauncher/11.0.5/modlauncher-11.0.5.jar', 'mixin': 'net/fabricmc/sponge-mixin/0.16.4+mixin.0.8.7/sponge-mixin-0.16.4+mixin.0.8.7.jar',
           'bus': 'net/neoforged/bus/8.0.5/bus-8.0.5.jar', 'asm': 'org/ow2/asm/asm/9.10.1/asm-9.10.1.jar', 'tree': 'org/ow2/asm/asm-tree/9.10.1/asm-tree-9.10.1.jar', 'commons': 'org/ow2/asm/asm-commons/9.10.1/asm-commons-9.10.1.jar'}

def main():
    libs = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else A / '.bibliotecas'
    for rel in PRECISA.values():
        p = libs / rel
        if p.exists(): continue
        p.parent.mkdir(parents=True, exist_ok=True)
        for casa in CASAS:
            try: p.write_bytes(urllib.request.urlopen(casa + rel, timeout=60).read()); break
            except OSError as e: erro = e
        else: sys.exit(f'Nao baixou {rel}: {erro}')
    def soma(qual, classe):
        with zipfile.ZipFile(libs / PRECISA[qual]) as z: return hashlib.sha256(z.read(classe)).hexdigest()
    troca = {'@BYTECODE@': soma('mixin', 'org/spongepowered/asm/util/Bytecode.class'), '@MIXINCONFIG@': soma('mixin', 'org/spongepowered/asm/mixin/transformer/MixinConfig.class'), '@PLUGIN@': soma('mixin', 'org/spongepowered/asm/launch/MixinLaunchPluginLegacy.class'), '@LOCKHELPER@': soma('bus', 'net/neoforged/bus/LockHelper.class')}
    with tempfile.TemporaryDirectory() as t:
        t = pathlib.Path(t); fontes = []
        for f in sorted((A / 'fonte').rglob('*.java')):
            s = f.read_text(encoding='utf8')
            for k, v in troca.items(): s = s.replace(k, v)
            d = t / 'fonte' / f.relative_to(A / 'fonte'); d.parent.mkdir(parents=True, exist_ok=True); d.write_text(s, encoding='utf8'); fontes.append(str(d))
        subprocess.run(['javac', '-proc:none', '-Xlint:-removal', '-nowarn', '--release', '21', '-g:source,lines', '-encoding', 'UTF-8', '-cp', ':'.join(str(libs / r) for r in PRECISA.values()), '-d', str(t / 'saida'), *fontes], check=True)
        alvo = A.parent / 'arquivos/mods' / f'floodborn-largada-{VERSAO}.jar'; alvo.parent.mkdir(parents=True, exist_ok=True)
        # Data fixa: a mesma fonte da sempre o mesmo arquivo.
        with zipfile.ZipFile(alvo, 'w', zipfile.ZIP_DEFLATED) as z:
            def poe(n, b): i = zipfile.ZipInfo(n, (2027, 1, 2, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; z.writestr(i, b)
            poe('META-INF/MANIFEST.MF', f'Manifest-Version: 1.0\nAutomatic-Module-Name: floodborn.largada\nImplementation-Title: FLOODBORN largada\nImplementation-Version: {VERSAO}\n\n')
            poe('META-INF/services/cpw.mods.modlauncher.api.ITransformationService', 'floodborn.largada.Largada\n')
            for c in sorted((t / 'saida').rglob('*.class')): poe(c.relative_to(t / 'saida').as_posix(), c.read_bytes())
    print(alvo.name, alvo.stat().st_size)

if __name__ == '__main__': main()
