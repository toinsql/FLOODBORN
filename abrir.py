"""Instala e abre o jogo de verdade (JAR, sem Gradle) no Linux. abrir.py instala <lar> | abrir.py joga <lar> <pasta do jogo> <heap> [-Dx=y ...]"""
import concurrent.futures as cf, hashlib, json, os, pathlib, re, shutil, subprocess, sys, time, urllib.request
NF = '21.1.268'
lar = pathlib.Path(sys.argv[2]).resolve(); L = lar / 'libraries'; V = lar / 'versions'

def pega(url, destino, sha1=None):
    destino = pathlib.Path(destino)
    if destino.exists() and (not sha1 or hashlib.sha1(destino.read_bytes()).hexdigest() == sha1): return
    destino.parent.mkdir(parents=True, exist_ok=True)
    for i in range(4):
        try:
            d = urllib.request.urlopen(url, timeout=60).read()
            if sha1 and hashlib.sha1(d).hexdigest() != sha1: raise IOError('soma errada ' + url)
            tmp = destino.with_name(destino.name + '.p%d' % os.getpid()); tmp.write_bytes(d); tmp.replace(destino); return
        except Exception as e:
            erro = e; time.sleep(2)
    raise erro

def serve(l):
    ok = not l.get('rules')
    for r in l.get('rules', []):
        o = r.get('os', {}).get('name')
        if o is None or o == 'linux': ok = r['action'] == 'allow'
    return ok

def instala():
    lar.mkdir(parents=True, exist_ok=True)
    m = json.load(urllib.request.urlopen('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'))
    v = next(x for x in m['versions'] if x['id'] == '1.21.1'); vj = V / '1.21.1' / '1.21.1.json'; pega(v['url'], vj, v['sha1'])
    j = json.load(open(vj)); c = j['downloads']['client']; pega(c['url'], V / '1.21.1' / '1.21.1.jar', c['sha1'])
    ix = j['assetIndex']; ij = lar / 'assets/indexes' / (ix['id'] + '.json'); pega(ix['url'], ij, ix['sha1'])
    todo = [(a['url'], L / a['path'], a['sha1']) for l in j['libraries'] if serve(l) for a in [l['downloads']['artifact']]]
    todo += [('https://resources.download.minecraft.net/%s/%s' % (h[:2], h), lar / 'assets/objects' / h[:2] / h, h) for h in {o['hash'] for o in json.load(open(ij))['objects'].values()}]
    with cf.ThreadPoolExecutor(48) as t: list(t.map(lambda a: pega(*a), todo))
    inst = lar / 'instalador.jar'; pega(f'https://maven.neoforged.net/releases/net/neoforged/neoforge/{NF}/neoforge-{NF}-installer.jar', inst)
    (lar / 'launcher_profiles.json').write_text('{"profiles":{}}')
    if not (lar / 'pronto').exists():
        subprocess.run(['java', '-jar', str(inst), '--installClient', str(lar)], check=True, cwd=lar, stdout=subprocess.DEVNULL)
        (lar / 'pronto').write_text('ok')
    print('instalado', len(todo))

def joga():
    game = pathlib.Path(sys.argv[3]).resolve(); heap = sys.argv[4]; extra = sys.argv[5:]
    nome = f'neoforge-{NF}'; nf = json.load(open(V / nome / (nome + '.json'))); mc = json.load(open(V / '1.21.1/1.21.1.json'))
    jar = V / nome / (nome + '.jar')
    if not jar.exists(): shutil.copy(V / '1.21.1/1.21.1.jar', jar)
    cp = {}
    for d in (mc, nf):
        for l in d['libraries']:
            if serve(l): k = l['name'].split(':'); cp[(k[0], k[1], k[3] if len(k) > 3 else '')] = str(L / l['downloads']['artifact']['path'])
    v = dict(auth_player_name='Dev', version_name=nome, game_directory=str(game), assets_root=str(lar / 'assets'), assets_index_name=mc['assetIndex']['id'], auth_uuid='380df991f603344ca090369bad2a924a', auth_access_token='0',
             user_type='legacy', version_type='release', clientid='0', auth_xuid='0', library_directory=str(L), classpath_separator=':', natives_directory=str(lar / 'natives'), launcher_name='qa', launcher_version='1', classpath=':'.join([*cp.values(), str(jar)]))
    (lar / 'natives').mkdir(exist_ok=True)
    def poe(a): return [re.sub(r'\$\{(\w+)\}', lambda m: v.get(m[1], ''), x) for x in a if isinstance(x, str)]
    jvm = poe(mc['arguments']['jvm']) + poe(nf['arguments']['jvm'])
    # Os mesmos ajustes da instancia do pacote.
    pacote = '-XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:ReservedCodeCacheSize=512m -XX:G1HeapRegionSize=4M -XX:G1NewSizePercent=20 -XX:G1ReservePercent=15 -XX:MaxGCPauseMillis=40 -XX:G1MixedGCCountTarget=4 -XX:InitiatingHeapOccupancyPercent=20 -XX:+ParallelRefProcEnabled -XX:+PerfDisableSharedMem'.split()
    cmd = ['java', '-Xms1g', '-Xmx' + heap, *pacote, *jvm, *extra, nf['mainClass'], *poe(mc['arguments']['game']), *poe(nf['arguments']['game']), '--width', '1280', '--height', '720']
    os.chdir(game); os.execvp('java', cmd)

{'instala': instala, 'joga': joga}[sys.argv[1]]()
