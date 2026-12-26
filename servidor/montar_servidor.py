"""Monta ou atualiza o servidor do FLOODBORN numa pasta, com os mesmos mods dos jogadores menos os que so servem na tela.

    python3 montar_servidor.py PASTA [--memoria MB] [--manifesto ARQUIVO_OU_ENDERECO]

Pode rodar de novo a cada novidade do pacote: baixa so o que mudou e tira os mods que sairam. Mundo, jogadores, server.properties e
argumentos do Java que ja existem ficam como estao. Precisa so de Python 3 e Java 21.
"""
import argparse, concurrent.futures as cf, hashlib, os, pathlib, re, subprocess, sys, time, urllib.request
MANIFESTO = 'https://raw.githubusercontent.com/toinsql/FLOODBORN/main/manifesto.txt'
NEOFORGE = '21.1.268'
INSTALADOR = f'https://maven.neoforged.net/releases/net/neoforged/neoforge/{NEOFORGE}/neoforge-{NEOFORGE}-installer.jar'
# So desenham ou mexem em menu. ModpackUtils e mcqoy derrubam a abertura do servidor.
SO_TELA = ('Controlling-', 'appleskin-', 'bettercombat-punchy-fix-', 'chat_heads-', 'cinematic-delight-', 'emiffect-', 'iris-', 'nowheel-',
           'punchy-', 'sodium-', 'sounds-', 'visualhealth-', 'ModpackUtils-', 'mcqoy-')
FORA = ('options.txt', 'resourcepacks/', 'shaderpacks/', 'floodborn/')
# Fica na pasta do atualizador, mas o servidor tambem le: sao as construcoes antigas ja convertidas.
VALE = ('floodborn/estruturas.bin',)
AJUSTES = {'level-type': 'tpirateswg\\:smp', 'view-distance': '10', 'simulation-distance': '6', 'sync-chunk-writes': 'false', 'allow-flight': 'true',
           'max-tick-time': '180000', 'network-compression-threshold': '256'}
JAVA = '-XX:+UseG1GC -XX:G1HeapRegionSize=8M -XX:G1ReservePercent=15 -XX:MaxGCPauseMillis=100 -XX:+ParallelRefProcEnabled -XX:+PerfDisableSharedMem'

def abre(url):
    for vez in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'floodborn-servidor'}), timeout=60)
        except OSError:
            if vez == 3: raise
            time.sleep(2 << vez)

def soma(arq):
    h = hashlib.sha512()
    with open(arq, 'rb') as f:
        while b := f.read(1 << 20): h.update(b)
    return h.hexdigest()

def baixa(pasta, sha, caminho, url):
    alvo = pasta / caminho
    if alvo.exists() and soma(alvo) == sha: return 0
    alvo.parent.mkdir(parents=True, exist_ok=True)
    parte = alvo.with_name(alvo.name + '.parte')
    with abre(url) as r, open(parte, 'wb') as f:
        while b := r.read(1 << 20): f.write(b)
    if soma(parte) != sha: parte.unlink(); raise OSError(f'{caminho} chegou diferente do manifesto')
    os.replace(parte, alvo)
    return 1

def memoria_boa():
    """Dois GB a menos que a maquina, entre 3 e 8 GB: o processo ocupa cerca de 1 GB alem do que o Java recebe."""
    try: total = os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_PHYS_PAGES') >> 20
    except (AttributeError, ValueError, OSError): return 4096
    return max(3072, min(8192, (total - 2048) // 512 * 512))

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('pasta', type=pathlib.Path); p.add_argument('--memoria', type=int); p.add_argument('--manifesto', default=MANIFESTO); p.add_argument('--sem-neoforge', action='store_true')
    a = p.parse_args(); pasta = a.pasta.resolve(); pasta.mkdir(parents=True, exist_ok=True)
    texto = abre(a.manifesto).read().decode('utf8') if a.manifesto.startswith('http') else pathlib.Path(a.manifesto).read_text(encoding='utf8')
    linhas = [l.split('\t') for l in texto.splitlines()[1:] if l.count('\t') >= 4]
    quero = {}
    for modo, sha, _, caminho, url in linhas:
        nome = pathlib.PurePosixPath(caminho).name
        if caminho.startswith(FORA) and caminho not in VALE or '-client.' in nome or caminho.startswith('mods/') and nome.startswith(SO_TELA): continue
        if '..' in pathlib.PurePosixPath(caminho).parts or caminho.startswith('/'): sys.exit(f'caminho estranho no manifesto: {caminho}')
        if modo == 'inicial' and (pasta / caminho).exists(): continue
        quero[caminho] = (sha, url)
    with cf.ThreadPoolExecutor(8) as ex: novos = sum(ex.map(lambda k: baixa(pasta, quero[k][0], k, quero[k][1]), quero))
    # So sai o que uma montagem anterior pos; mod que o dono acrescentou fica.
    lista = pasta / 'floodborn-servidor.txt'
    antes = set(lista.read_text(encoding='utf8').split('\n')) if lista.exists() else set()
    for velho in antes - set(quero):
        if velho.startswith('mods/') and (pasta / velho).exists(): (pasta / velho).unlink(); print('saiu', velho)
    lista.write_text('\n'.join(sorted(quero)), encoding='utf8')
    regras = pasta / 'server.properties'
    if not regras.exists(): regras.write_text(''.join(f'{k}={v}\n' for k, v in AJUSTES.items()), encoding='utf8')
    java = pasta / 'user_jvm_args.txt'
    if not java.exists() or a.memoria or 'Xmx' not in java.read_text(encoding='utf8'):
        mb = a.memoria or memoria_boa(); java.write_text(f'-Xms{min(mb, 2048)}m\n-Xmx{mb}m\n' + JAVA.replace(' ', '\n') + '\n', encoding='utf8')
    if not a.sem_neoforge and not (pasta / f'libraries/net/neoforged/neoforge/{NEOFORGE}').exists():
        inst = pasta / 'instalador-neoforge.jar'
        with abre(INSTALADOR) as r: inst.write_bytes(r.read())
        subprocess.run(['java', '-jar', str(inst), '--installServer', str(pasta)], cwd=pasta, check=True); inst.unlink()
    mods = sum(k.startswith('mods/') for k in quero)
    print(f'{mods} mods, {novos} arquivos novos. Falta aceitar o eula.txt (na primeira vez) e abrir com run.sh ou run.bat.')

if __name__ == '__main__': main()
