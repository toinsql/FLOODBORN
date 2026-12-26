"""Canal de teste: um manifesto que so vale para quem pedir, sem tocar na main.

    python3 teste.py TPIRATESWG.jar RAMO

Escreve teste/manifesto.txt e poe os dois arquivos em teste/, que vao junto com o ramo. Deixar a pasta teste/ num commit so dela: o JAR e grande e nao
deve ir para a main. Quem testa cria, na pasta do jogo, floodborn/manifesto_url.txt com o endereco mostrado no fim. Apagar esse arquivo
volta para o pacote normal.

Para publicar de verdade depois do teste: python3 teste.py TPIRATESWG.jar RAMO --publicar troca as mesmas duas linhas em downloads.tsv. Antes de
levar para a main, os dois arquivos da pasta .anexos/ precisam estar na versao "arquivos" do GitHub.
"""
import hashlib, pathlib, re, shutil, subprocess, sys, urllib.parse
R = pathlib.Path(__file__).resolve().parent
ANEXO = 'https://github.com/toinsql/FLOODBORN/releases/download/arquivos/'
if len(sys.argv) < 3: sys.exit(__doc__)
jar, ramo = pathlib.Path(sys.argv[1]), sys.argv[2]
publicar = '--publicar' in sys.argv
BASE = 'https://raw.githubusercontent.com/toinsql/FLOODBORN/'; NO_RAMO = BASE + urllib.parse.quote(ramo) + '/teste/'
anexos = R / ('.anexos' if publicar else 'teste'); anexos.mkdir(exist_ok=True)
for velho in anexos.glob('*.jar'): velho.unlink()
novas = {}
for origem, caminho, modo in ((jar, 'mods/tpirateswg-2.0.0.jar', 'sempre'), (R / 'atualizador.jar', 'floodborn/atualizador.jar', 'proprio')):
    b = origem.read_bytes(); h = hashlib.sha512(b).hexdigest(); nome = f'{h[:10]}-{pathlib.PurePosixPath(caminho).name}'
    shutil.copyfile(origem, anexos / nome); novas[caminho] = f'{modo}\t{h}\t{len(b)}\t{caminho}\t{ANEXO if publicar else NO_RAMO}{nome}'; print('anexo', nome, len(b))
def troca(texto):
    for caminho, linha in novas.items():
        texto, n = re.subn(rf'(?m)^[^\t\n]+\t[0-9a-f]{{128}}\t\d+\t{re.escape(caminho)}\t.*$', lambda m: linha, texto)
        if n != 1: sys.exit(f'{caminho}: {n} linhas')
    return texto
if publicar:
    tsv = R / 'downloads.tsv'; tsv.write_text(troca(tsv.read_text(encoding='utf8')), encoding='utf8', newline='\n')
    subprocess.run([sys.executable, R / 'montar.py'], check=True); sys.exit()
subprocess.run([sys.executable, R / 'montar.py'], check=True)
texto = troca((R / 'manifesto.txt').read_text(encoding='utf8')).replace(BASE + 'main/', BASE + urllib.parse.quote(ramo) + '/')
(R / 'teste/manifesto.txt').write_text(texto, encoding='utf8', newline='\n')
print('endereco:', BASE + urllib.parse.quote(ramo) + '/teste/manifesto.txt')
