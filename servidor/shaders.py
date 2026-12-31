"""Confere os seis ZIPs instalados e o material de água que cada pacote anuncia ao Iris."""
import re
import sys
from pathlib import Path
from zipfile import ZipFile

packs = {
    'superDuperVanilla.zip': 11102,
    'Kappa_v5.3.zip': 10001,
    '§lE-LITE shaders 5.1.5.zip': 10008,
    'photon_v1.4.zip': 10001,
    'ComplementaryUnbound_r5.10.1.zip': 32000,
    'ComplementaryReimagined_r5.10.1.zip': 32000,
}


def check(folder):
    for name, material in packs.items():
        with ZipFile(folder / name) as pack:
            if pack.testzip() is not None:
                raise ValueError(name)
            path, = [p for p in pack.namelist() if p.endswith('shaders/block.properties')]
            text = pack.read(path).decode('utf-8', errors='replace')
            text = re.sub(r'\\\r?\n', ' ', text)
            lines = re.findall(rf'^\s*block\.{material}\s*=([^\n]+)', text, re.M)
            if not any(token in line.split() for line in lines for token in ('water', 'minecraft:water')):
                raise ValueError(f'{name} sem material de água esperado {material}')
            print(name, material)


if __name__ == '__main__':
    check(Path(sys.argv[1]))
