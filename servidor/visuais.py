"""Confere referências locais explícitas nos modelos dos mods do FLOODBORN."""
import json
from pathlib import Path
import struct
import sys
from zipfile import ZipFile

MODS = ('calmaria', 'fighting-arts', 'pirate_maps', 'reel_and_ripple',
        'Toin-Pirate-Sable-Seas', 'tpirateswg', 'zenith-bosses')


def conferir(pasta):
    erros = []
    for mod in MODS:
        arquivos = list(pasta.glob(mod + '-*.jar'))
        if len(arquivos) != 1:
            erros.append(f'{mod} apareceu {len(arquivos)} vezes')
            continue
        with ZipFile(arquivos[0]) as jar:
            nomes = set(jar.namelist())
            dominios = {n.split('/')[1] for n in nomes if n.startswith('assets/')} - {'minecraft'}
            modelos = [n for n in nomes if n.startswith('assets/') and '/models/' in n and n.endswith('.json')]
            for nome in sorted(modelos):
                modelo = json.loads(jar.read(nome))
                refs = [(v, 'textures', 'png') for v in modelo.get('textures', {}).values()]
                refs.append((modelo.get('parent'), 'models', 'json'))
                for ref, tipo, ext in refs:
                    if not isinstance(ref, str) or ':' not in ref:
                        continue
                    dominio, caminho = ref.split(':', 1)
                    alvo = f'assets/{dominio}/{tipo}/{caminho}.{ext}'
                    if dominio in dominios and alvo not in nomes:
                        erros.append(f'{mod} / {nome} pede {alvo}')
            if mod == 'tpirateswg':
                png = jar.read('assets/tpirateswg/textures/gui/fb/pegada.png')
                if struct.unpack_from('>II', png, 16) != (4, 4):
                    erros.append('A textura da pegada precisa medir 4 × 4 pixels')
            print(f'{mod} — {len(modelos)} modelos')
    if erros:
        sys.exit('\n'.join(erros))


if __name__ == '__main__':
    conferir(Path(sys.argv[1]))
