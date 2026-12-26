import hashlib, os, pathlib, re, subprocess, sys, time
R = pathlib.Path(__file__).resolve().parent.parent
# Espaco e acento no caminho, como na pasta de muita gente.
I = pathlib.Path(os.environ.get('RUNNER_TEMP', '/tmp')) / 'Área de Trabalho' / 'FLOODBORN'; G = I / 'minecraft'; F = G / 'floodborn'
F.mkdir(parents=True)
def da_main(p): return subprocess.run(['git', '-C', str(R), 'show', 'FETCH_HEAD:' + p], check=True, capture_output=True).stdout
(F / 'atualizador.jar').write_bytes(da_main('atualizador.jar')); (I / 'instance.cfg').write_bytes(da_main('instancia/instance.cfg'))
novo, velho = (R / 'teste/manifesto.txt').read_text(encoding='utf8'), da_main('manifesto.txt').decode('utf8')
erros = []
def certo(nome, ok): print('ok   ' if ok else 'ERRO ', nome, flush=True); ok or erros.append(nome)
# O lancador de mentira e o pai do atualizador e some depois, como o Prism.
LANCA = "import subprocess,sys,time;r=subprocess.run(['java','-Djava.awt.headless=true','-jar',sys.argv[1],sys.argv[2]]).returncode;time.sleep(3);sys.exit(r)"
def abre(nome):
    t = time.time(); r = subprocess.run([sys.executable, '-c', LANCA, str(F / 'atualizador.jar'), str(G)], timeout=600, capture_output=True)
    print('==', nome, f'{time.time() - t:.0f} s'); print(r.stdout.decode('utf8', 'replace')[-300:], r.stderr.decode('utf8', 'replace')[-600:]); certo(nome + ': saiu bem', r.returncode == 0); time.sleep(8)
    print([l for l in (I / 'instance.cfg').read_text(encoding='utf8').splitlines() if 'MaxMem' in l or 'JvmArgs' in l])
def confere(nome, manifesto):
    ruins = []
    for c in (l.split('\t') for l in manifesto.split('\n')[1:]):
        if len(c) != 5 or c[0] == 'inicial': continue
        p = F / 'versoes' / (c[1][:16] + '.jar') if c[0] == 'proprio' else G / c[3]
        if not p.exists() or hashlib.sha512(p.read_bytes()).hexdigest() != c[1]: ruins.append(c[3])
    print(ruins[:8]); certo(nome + ': arquivos iguais ao manifesto', not ruins)
abre('pacote publicado'); confere('pacote publicado', velho)
(F / 'manifesto_url.txt').write_text('https://raw.githubusercontent.com/toinsql/FLOODBORN/claude/elegant-cannon-4qsfz2/teste/manifesto.txt\r\n', encoding='utf8', newline='')
abre('versao nova'); confere('versao nova', novo)
certo('atualizador novo marcado', (F / 'atual.txt').read_text().startswith('482452d3ad'))
abre('segunda abertura'); confere('segunda abertura', novo)
(F / 'manifesto_url.txt').unlink()
abre('volta'); confere('volta', velho); certo('Calmaria saiu na volta', not list((G / 'mods').glob('calmaria*')))
print('TUDO CERTO' if not erros else erros); sys.exit(bool(erros))
