"""Prova o reinicio do jogo sem abrir o Minecraft: um jogo de mentira, um Prism de mentira e o atualizador.jar de verdade. Windows, Linux e macOS.

    python atualizador/prova/provar.py

Confere que o jogo fecha, a novidade entra, o jogo volta uma vez so e com os mesmos argumentos.
"""
import os, pathlib, shutil, subprocess, sys, tempfile, time
A = pathlib.Path(__file__).resolve().parent; R = A.parent.parent; ID = 'Flood born 1.0'
BASE = pathlib.Path(os.environ.get('PROVA_BASE') or tempfile.mkdtemp(prefix='volta')); JOGO = BASE / 'Área de Trabalho' / ID / 'minecraft'
DADOS = BASE / 'Área de Trabalho'  # a pasta de dados do Prism
AMB = os.environ | {'PROVA_AQUI': str(A), 'PROVA_BASE': str(BASE), 'PROVA_PYTHON': 'python' if os.name == 'nt' else 'python3', 'PYTHONUTF8': '1'}
ARGS = ['--gameDir', str(JOGO), '--accessToken', 'chave secreta', '--userProperties', '{}', '--vazio', '']
JAVA = ['java', '-cp', str(BASE), 'Jogo', *ARGS]

def prism(pede):
    """A primeira copia abre o jogo e fica; as outras so deixam recado, como o Prism."""
    rec, dono, diario = BASE / 'recado', BASE / 'dono', open(BASE / 'prism.log', 'a', encoding='utf8')
    diz = lambda *a: print(*a, file=diario, flush=True)
    if dono.exists(): rec.write_text('\n'.join(pede), encoding='utf8'); diz('recado', pede); return
    dono.touch(); fim = time.time() + 100
    while time.time() < fim:
        if rec.exists(): time.sleep(.1); pede = rec.read_text(encoding='utf8').split('\n'); rec.unlink()
        if pede:
            assert pede == ['--dir', str(DADOS), '--launch', ID], pede
            pede = None; amb = AMB | {'INST_ID': ID, 'INST_DIR': str(JOGO.parent)}
            subprocess.run(['java', '-Djava.awt.headless=true', '-jar', str(JOGO / 'floodborn/atualizador.jar'), str(JOGO)], env=amb)
            g = subprocess.Popen(JAVA, env=amb, cwd=JOGO); diz('abriu')
            while g.poll() is None:
                if rec.exists(): diz('RECUSADO'); rec.unlink()
                time.sleep(.1)
            diz('fechou')
        time.sleep(.2)

def prepara():
    shutil.rmtree(JOGO, ignore_errors=True); (JOGO / 'floodborn').mkdir(parents=True); shutil.copy(R / 'atualizador.jar', JOGO / 'floodborn')
    m = (R / 'manifesto.txt').read_text(encoding='utf8').split('\n'); um = [l for l in m if '\tconfig/artifacts/items.toml\t' in l]; dois = [l for l in m if '\tconfig/carryon-common.toml\t' in l]
    (BASE / 'm.txt').write_text('\n'.join([m[0], *um]) + '\n', encoding='utf8'); (JOGO / 'floodborn/manifesto_url.txt').write_text((BASE / 'm.txt').as_uri(), encoding='utf8')
    subprocess.run(['java', '-Djava.awt.headless=true', '-jar', str(JOGO / 'floodborn/atualizador.jar'), str(JOGO)], check=True)
    (BASE / 'm.txt').write_text('\n'.join(['floodborn\t1\tnova', *um, *dois]) + '\n', encoding='utf8')

def confere(nome):
    fim = time.time() + 80; v = JOGO / 'vidas.txt'
    while time.time() < fim and not (v.exists() and v.read_text(encoding='utf8', errors='replace').count('\n') > 1): time.sleep(.3)
    time.sleep(6)
    ls = v.read_text(encoding='utf8').splitlines(); certo = '|'.join(ARGS)
    print(nome, *ls, sep='\n  ')
    if ls != [certo, certo]: sys.exit(f'ERRO em {nome}: o jogo devia ter aberto duas vezes, com os mesmos argumentos')
    if not (JOGO / 'config/carryon-common.toml').exists(): sys.exit(f'ERRO em {nome}: a novidade nao entrou')
    if any(b'chave secreta' in p.read_bytes() for p in (JOGO / 'floodborn').rglob('*.txt')): sys.exit(f'ERRO em {nome}: a chave da conta foi parar num arquivo')

if '--prism' in sys.argv: prism(sys.argv[sys.argv.index('--prism') + 1:]); sys.exit()
subprocess.run(['javac', '-encoding', 'UTF-8', '-d', str(BASE), str(A / 'Jogo.java')], check=True)
exe = BASE / ('prismlauncher.exe' if os.name == 'nt' else 'prismlauncher'); subprocess.run(['gcc', '-o', str(exe), str(A / 'prismlauncher.c')], check=True)
prepara(); subprocess.run(JAVA, cwd=JOGO, env={k: v for k, v in AMB.items() if not k.startswith('INST_')}, check=True); confere('Lancador que chama o Java direto')
time.sleep(16); prepara(); p = subprocess.Popen([str(exe), '--dir', str(DADOS), '--launch', ID], cwd=A, env=AMB)
confere('Prism'); d = (BASE / 'prism.log').read_text(encoding='utf8'); print(d)
if d.count('abriu') != 2 or 'RECUSADO' in d: sys.exit('ERRO: o Prism devia ter recebido um pedido so, com o jogo ja fechado')
print('TUDO CERTO')
