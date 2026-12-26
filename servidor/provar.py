"""Prova uma versao do pacote antes de ela chegar aos jogadores: monta a pasta de um jogador e um servidor, liga o servidor de verdade e desliga.

    python3 servidor/provar.py PASTA_NOVA [--so-jogador]

Usa o manifesto.txt desta pasta. Sai com erro se faltar mod, se houver mod repetido, se um arquivo nao baixar ou se o servidor nao abrir.
"""
import os, pathlib, queue, shutil, subprocess, sys, threading, time
R = pathlib.Path(__file__).resolve().parent.parent
P = pathlib.Path(sys.argv[1]).resolve(); LIMITE = 20 * 60
for d in ('jogador', 'servidor'):
    (P / d / 'floodborn').mkdir(parents=True, exist_ok=True)
    (P / d / 'floodborn/manifesto_url.txt').write_text((R / 'manifesto.txt').as_uri(), encoding='utf8')
print('== Pasta de um jogador', flush=True)
subprocess.run(['java', '-Djava.awt.headless=true', '-jar', str(R / 'atualizador.jar'), str(P / 'jogador')], check=True, env=os.environ | {'LC_ALL': 'C.UTF-8'})
if not (P / 'jogador/floodborn/instalado.txt').exists() or (P / 'jogador/floodborn/versao.txt').read_text() not in (R / 'manifesto.txt').read_text(encoding='utf8').split('\n')[0]: sys.exit('ERRO: o atualizador nao entregou esta versao')
subprocess.run([sys.executable, str(R / 'pacote.py'), 'conferir', str(P / 'jogador')], check=True)
if '--so-jogador' in sys.argv: sys.exit()
print('== Servidor', flush=True)
S = P / 'servidor'; (S / 'eula.txt').write_text('eula=true\n'); shutil.copy(R / 'servidor.jar', S)
p = subprocess.Popen(['java', '-jar', 'servidor.jar'], cwd=S, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace')
linhas = queue.Queue(); threading.Thread(target=lambda: [linhas.put(l) for l in p.stdout] + [linhas.put(None)], daemon=True).start()
inicio, fim, ligou, motivo = time.time(), [], False, ''
while True:
    try: l = linhas.get(timeout=max(1, LIMITE - (time.time() - inicio)))
    except queue.Empty: motivo = f'nao terminou em {LIMITE // 60} minutos'; break
    if l is None: break
    fim = fim[-400:] + [l]
    if '[FLOODBORN]' in l or 'Done (' in l or 'Preparing spawn' in l: print(l.rstrip(), flush=True)
    if 'For help, type' in l and not ligou: ligou = True; print(f'ligou em {time.time() - inicio:.0f} s', flush=True); p.stdin.write('stop\n'); p.stdin.flush()
    if 'O servidor caiu' in l or 'para atualizar agora' in l: motivo = l.strip(); break
if motivo: p.kill()
elif not ligou or p.wait(120): motivo = 'o servidor fechou antes da hora'
if motivo:
    print(''.join(fim)); [print(f'--- {c.name}\n' + c.read_text(encoding='utf8', errors='replace')[:6000]) for c in (S / 'crash-reports').glob('*')]
    sys.exit('ERRO: ' + motivo)
print('Servidor abriu e fechou bem.')
