"""Compila o atualizador e o servidor. So e preciso rodar depois de mexer nos .java desta pasta. Precisa do JDK 21.

    python3 atualizador/montar.py

Escreve atualizador.jar e servidor.jar na raiz (o mesmo programa, com portas de entrada diferentes) e a copia que vai na instancia do Prism.
Os mesmos fontes dao sempre o mesmo arquivo, byte a byte, com o mesmo JDK.
"""
import pathlib, shutil, subprocess, tempfile, zipfile
A = pathlib.Path(__file__).resolve().parent; R = A.parent
with tempfile.TemporaryDirectory() as t:
    t = pathlib.Path(t)
    subprocess.run(['javac', '--release', '21', '-encoding', 'UTF-8', '-g:none', '-d', str(t), *map(str, sorted((A / 'floodborn').glob('*.java')))], check=True)
    arquivos = {p.relative_to(t).as_posix(): p.read_bytes() for p in t.rglob('*.class')}
arquivos |= {'floodborn/' + p.name: p.read_bytes() for p in (A / 'floodborn').iterdir() if p.suffix in ('.png', '.ttf')}
for nome, porta in (('atualizador.jar', 'Atualizador'), ('servidor.jar', 'Servidor')):
    with zipfile.ZipFile(R / nome, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, b in [('META-INF/MANIFEST.MF', f'Manifest-Version: 1.0\r\nMain-Class: floodborn.{porta}\r\n\r\n'.encode())] + sorted(arquivos.items()):
            i = zipfile.ZipInfo(n, (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16; i.create_system = 3; z.writestr(i, b)
shutil.copyfile(R / 'atualizador.jar', R / 'instancia/.minecraft/floodborn/atualizador.jar')
print('atualizador.jar e servidor.jar prontos')
