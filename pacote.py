"""Mexe no pacote do FLOODBORN. Sem nada depois do nome, abre um menu.

    python pacote.py                         menu (no Windows: dois cliques em ATUALIZAR.bat)
    python pacote.py adicionar LINK_OU_JAR   poe um mod, resourcepack ou shader; se ja existe, troca a versao
    python pacote.py remover NOME            tira
    python pacote.py atualizar NOME          leva para a versao mais nova do Modrinth
    python pacote.py novidades               mostra o que tem versao mais nova
    python pacote.py instancia [PASTA]       compara com uma instancia do Prism e pergunta o que levar
    python pacote.py publicar [--teste]      envia. Com --teste, so para o canal de teste
    python pacote.py conferir PASTA          procura mod repetido ou faltando numa pasta de jogo ja baixada

LINK: pagina do Modrinth, endereco direto do arquivo no CurseForge (mediafilez.forgecdn.net ou edge.forgecdn.net) ou anexo de uma versao no GitHub.
Precisa so de Python 3.11. Para publicar pelo computador, tambem de git e gh (https://cli.github.com).
"""
import hashlib, io, json, os, pathlib, re, shutil, subprocess, sys, tomllib, urllib.error, urllib.parse, urllib.request, zipfile
R = pathlib.Path(__file__).resolve().parent
REPO, TAG = 'toinsql/FLOODBORN', 'arquivos'
ANEXO = f'https://github.com/{REPO}/releases/download/{TAG}/'
MC, CARREGADOR = '1.21.1', 'neoforge'
ANEXOS, TSV, CREDITOS, TELA = R / '.anexos', R / 'downloads.tsv', R / 'CREDITOS.md', R / 'servidor/so_tela.txt'
CASAS = ('cdn.modrinth.com', 'edge.forgecdn.net', 'mediafilez.forgecdn.net', 'github.com')
PASTAS = {'mod': ('mods', 'sempre'), 'resourcepack': ('resourcepacks', 'inicial'), 'shader': ('shaderpacks', 'inicial')}

class Erro(Exception): pass

# ---- Rede e arquivos ---------------------------------------------------------------------------------------------------

def abre(url, dados=None):
    cab = {'User-Agent': 'modpack-manifest/1.0'} | ({'Content-Type': 'application/json'} if dados is not None else {})
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=None if dados is None else json.dumps(dados).encode(), headers=cab), timeout=120) as r: return r.read()
    except urllib.error.HTTPError as e: raise Erro(f'{url} respondeu {e.code}' + (': confira o link' if e.code == 404 else ''))
    except OSError as e: raise Erro(f'Sem resposta de {urllib.parse.urlsplit(url).hostname}: {e}')

def modrinth(caminho, dados=None): return json.loads(abre('https://api.modrinth.com/v2/' + caminho, dados))
def sha(b): return hashlib.sha512(b).hexdigest()
def endereco(u): return urllib.parse.quote(u, safe="%/:?=&+~',()!$*;@")

def ler(): return [l.split('\t') for l in TSV.read_text(encoding='utf8').splitlines() if l.strip()]
def gravar(linhas): TSV.write_text(''.join('\t'.join(l) + '\n' for l in linhas), encoding='utf8', newline='\n')
def nome(l): return l[3].rsplit('/', 1)[1]
def projeto(url): m = re.search(r'modrinth\.com/data/(\w+)/', url); return m and m[1]

def raiz(n):
    """Nome do mod sem a versao: sable-neoforge-1.2.jar e sable-neoforge-1.3.jar dao o mesmo."""
    return re.split(r'[-_ +.]+v?\d', re.sub(r'\.(jar|zip)$', '', n).lower(), maxsplit=1)[0].translate(str.maketrans('_ .', '---'))

# ---- Mudar a lista -----------------------------------------------------------------------------------------------------

def creditos(sai, entra=None):
    """entra = (nome, pagina, arquivo)."""
    ls = CREDITOS.read_text(encoding='utf8').splitlines()
    velhas = [k for k, l in enumerate(ls) if l.startswith('| [') and any(f'`{s}`' in l for s in sai)]
    if entra:
        nova = f"| [{entra[0].replace('|', '/')}]({entra[1]}) | `{entra[2]}` |"
        if velhas: ls[velhas.pop(0)] = nova
        else:
            tabela = [k for k, l in enumerate(ls) if l.startswith('| [')]
            i = next((k for k in tabela if ls[k][3:].lower() > nova[3:].lower()), tabela[-1] + 1)
            ls.insert(i, nova); velhas = [k + (k >= i) for k in velhas]
    ls = [l for k, l in enumerate(ls) if k not in velhas]
    CREDITOS.write_text('\n'.join(ls) + '\n', encoding='utf8', newline='\n')

def poe(linha, titulo=None, pagina=None, so_tela=False):
    """Poe a linha no lugar da versao anterior do mesmo mod, se havia."""
    linhas = ler(); pasta = linha[3].split('/')[0]; pr = projeto(linha[4])
    velhas = [l for l in linhas if l[3].startswith(pasta + '/') and (l[3] == linha[3] or pr and projeto(l[4]) == pr or raiz(nome(l)) == raiz(nome(linha)))]
    if any(l[1] == linha[1] for l in linhas if l[3].startswith(pasta + '/')): print(f'  = {nome(linha)} ja esta no pacote'); return False
    for l in velhas: print(f'  - sai   {nome(l)}')
    # Arquivo pequeno posto a mao em arquivos/ tambem sai, senao o jogo abriria com dois.
    for p in (R / 'arquivos' / pasta).glob('*'):
        if p.is_file() and raiz(p.name) == raiz(nome(linha)): print(f'  - sai   arquivos/{pasta}/{p.name}'); p.unlink()
    print(f'  + entra {nome(linha)} ({int(linha[2]) / 1e6:.1f} MB)')
    i = linhas.index(velhas[0]) if velhas else len(linhas)
    gravar([l for l in linhas[:i] if l not in velhas] + [linha] + [l for l in linhas[i:] if l not in velhas])
    creditos([nome(l) for l in velhas], (titulo, pagina, nome(linha)) if pagina else None)
    if so_tela and pasta == 'mods':
        t = TELA.read_text(encoding='utf8'); ja = [x for x in t.splitlines() if x and not x.startswith('#')]
        if not nome(linha).startswith(tuple(ja)):
            TELA.write_text(t + re.match(r'.*?(?=[-_ +.]+v?\d|\.jar$)', nome(linha))[0] + '\n', encoding='utf8', newline='\n'); print('    so serve na tela: o servidor nao vai baixar')
    return True

def do_modrinth(ident, versao=None, so_tela=False, vistos=None):
    vistos = set() if vistos is None else vistos
    p = modrinth('project/' + urllib.parse.quote(ident))
    if p['id'] in vistos: return
    vistos.add(p['id'])
    tipo = p['project_type']
    if tipo not in PASTAS: raise Erro(f"{p['title']} e um {tipo}: so entram mods, resourcepacks e shaders")
    if versao:
        v = next((x for x in modrinth(f"project/{p['id']}/version") if versao in (x['id'], x['version_number'])), None)
        if not v: raise Erro(f"{p['title']} nao tem a versao {versao}")
        if tipo == 'mod' and (CARREGADOR not in v['loaders'] or MC not in v['game_versions']): raise Erro(f"{p['title']} {v['version_number']} nao serve para NeoForge {MC}")
    else:
        q = {'game_versions': json.dumps([MC])} | ({'loaders': json.dumps([CARREGADOR])} if tipo == 'mod' else {})
        todas = modrinth(f"project/{p['id']}/version?" + urllib.parse.urlencode(q))
        if not todas: raise Erro(f"{p['title']} nao tem versao para {'NeoForge ' if tipo == 'mod' else ''}{MC}")
        v = next((x for x in todas if x['version_type'] == 'release'), todas[0])
        # O pacote pode usar uma versao mais nova que a ultima final: pedir o mod de novo nao pode voltar para tras.
        ja = next((l for l in ler() if projeto(l[4]) == p['id']), None)
        if ja:
            a = modrinth(f'version_file/{ja[1]}?algorithm=sha512')
            if a['date_published'] >= v['date_published']: print(f"  = {p['title']} ja esta no pacote, na versao {a['version_number']}. Para outra, use o link da versao"); return
        if v['version_type'] != 'release': print(f"  ! {p['title']}: so existe versao {v['version_type']}")
    f = next((x for x in v['files'] if x['primary']), v['files'][0]); pasta, modo = PASTAS[tipo]
    tela = so_tela or p.get('server_side') == 'unsupported' or v.get('environment', '').startswith('client_only')
    poe([modo, f['hashes']['sha512'], str(f['size']), f"{pasta}/{f['filename']}", endereco(f['url'])], p['title'], f"https://modrinth.com/project/{p['id']}", tela)
    # O que ele precisa para abrir entra junto.
    tem = {projeto(l[4]) for l in ler()}
    for d in v['dependencies']:
        if d['dependency_type'] == 'required' and d.get('project_id') and d['project_id'] not in tem:
            print(f"  {p['title']} precisa de outro mod:")
            try: do_modrinth(d['project_id'], vistos=vistos)
            except Erro as e: print(f'  ! {e}. Se ele ja vem de outro lugar (CurseForge, por exemplo), tudo bem; a conferencia dira')

def proprio(b, n, so_tela=False):
    """Arquivo que nao esta no Modrinth: vira anexo da versao "arquivos", com o comeco da assinatura no nome."""
    if not zipfile.is_zipfile(io.BytesIO(b)): raise Erro(f'{n} nao e um JAR valido')
    if not n.endswith('.jar'): raise Erro(f'{n}: por aqui so entram JARs')
    h = sha(b); a = re.sub(r'[^A-Za-z0-9.+-]', '.', f'{h[:10]}-{n}')
    ANEXOS.mkdir(exist_ok=True); (ANEXOS / a).write_bytes(b)
    poe(['sempre', h, str(len(b)), 'mods/' + n, ANEXO + urllib.parse.quote(a)], so_tela=so_tela)

def adicionar(alvo, so_tela=False):
    alvo = alvo.strip().strip('"'); arq = pathlib.Path(alvo)
    if arq.is_file():
        b = arq.read_bytes()
        try: v = modrinth(f'version_file/{sha(b)}?algorithm=sha512')
        except Erro: v = None
        return do_modrinth(v['project_id'], v['id'], so_tela) if v else proprio(b, arq.name, so_tela)
    u = urllib.parse.urlsplit(alvo); partes = [urllib.parse.unquote(x) for x in u.path.split('/') if x]
    if not u.scheme:
        if re.fullmatch(r'[\w!@$().+-]+', alvo) and not alvo.endswith('.jar'): return do_modrinth(alvo, so_tela=so_tela)
        raise Erro(f'Nao achei o arquivo {alvo}')
    if u.hostname in ('modrinth.com', 'www.modrinth.com') and len(partes) >= 2: return do_modrinth(partes[1], partes[3] if len(partes) > 3 and partes[2] == 'version' else None, so_tela)
    if u.hostname == 'cdn.modrinth.com' and len(partes) >= 5: return do_modrinth(partes[1], partes[3], so_tela)
    if u.hostname and u.hostname.endswith('curseforge.com'):
        raise Erro('A pagina do CurseForge nao deixa programas lerem. Clique em Download, depois com o botao direito em "try again" (ou no arquivo baixado, no navegador), copie o endereco que comeca com https://mediafilez.forgecdn.net e use esse')
    if u.scheme != 'https' or u.hostname not in CASAS: raise Erro(f'{u.hostname or alvo}: so entram enderecos do Modrinth, do CurseForge e do GitHub')
    if u.hostname == 'github.com' and partes[2:4] != ['releases', 'download']: raise Erro('Do GitHub, use o endereco de um arquivo anexado a uma versao (botao direito no arquivo, copiar link)')
    b = abre(endereco(alvo)); n = partes[-1]
    # Arrastado na pagina da versao, sem a assinatura no nome: guarda uma copia que ninguem troca por engano.
    if alvo.lower().startswith(ANEXO.lower()) and not re.match('[0-9a-f]{10}-', n): return proprio(b, n, so_tela)
    if alvo.lower().startswith(ANEXO.lower()): n = n[11:]
    if not zipfile.is_zipfile(io.BytesIO(b)): raise Erro(f'{n} nao e um JAR valido')
    poe(['sempre', sha(b), str(len(b)), 'mods/' + n, endereco(alvo)], so_tela=so_tela)

def acha(texto):
    t = texto.strip().lower(); todos = ler()
    certos = [l for l in todos if t in (nome(l).lower(), raiz(nome(l)))] or [l for l in todos if t in nome(l).lower()]
    if not certos: raise Erro(f'Nada no pacote tem "{texto}" no nome')
    if len(certos) > 1: raise Erro(f'"{texto}" serve para mais de um. Escreva o nome inteiro:\n' + '\n'.join('    ' + nome(l) for l in certos))
    return certos[0]

def remover(texto):
    solto = [p for p in (R / 'arquivos/mods').glob('*.jar') if texto.strip().lower() in (p.name.lower(), raiz(p.name))]
    if solto: solto[0].unlink(); print(f'  - sai   {solto[0].name}'); return
    l = acha(texto); gravar([x for x in ler() if x != l]); creditos([nome(l)]); print(f'  - sai   {nome(l)}')

def novas(linhas):
    """assinatura -> versao mais nova, so para quem tem. Quem usa versao final nao pula para beta."""
    hs = [l[1] for l in linhas if projeto(l[4]) and l[3].startswith('mods/')]
    if not hs: return {}
    agora = modrinth('version_files', {'hashes': hs, 'algorithm': 'sha512'})
    ult = modrinth('version_files/update', {'hashes': hs, 'algorithm': 'sha512', 'loaders': [CARREGADOR], 'game_versions': [MC]})
    return {h: v for h, v in ult.items() if h in agora and v['id'] != agora[h]['id'] and v['date_published'] > agora[h]['date_published'] and not (agora[h]['version_type'] == 'release' != v['version_type'])}

def atualizar(texto):
    l = acha(texto)
    if not projeto(l[4]): raise Erro(f'{nome(l)} nao vem do Modrinth. Use adicionar com o link ou o arquivo novo')
    v = novas([l]).get(l[1])
    if not v: print(f'  = {nome(l)} ja e a versao mais nova'); return
    do_modrinth(v['project_id'], v['id'])

def novidades():
    todos = ler(); n = novas(todos)
    for l in todos:
        if l[1] in n: print(f"  {nome(l)}  ->  {n[l[1]]['version_number']}  ({n[l[1]]['date_published'][:10]})")
    print(f'{len(n)} com versao mais nova. Atualize um de cada vez: "atualizar NOME".')

# ---- Instancia do Prism ------------------------------------------------------------------------------------------------

def instancia(pasta=None):
    pasta = pathlib.Path(pasta or os.environ.get('FLOODBORN_INSTANCIA') or input('Pasta da instancia (no Prism: botao direito, Pasta): ').strip().strip('"'))
    jogo = next((p for p in (pasta / 'minecraft', pasta / '.minecraft', pasta) if (p / 'mods').is_dir()), None)
    if not jogo: raise Erro(f'Nao achei a pasta mods em {pasta}')
    guarda = R / '.ignorar.txt'; fora = set(guarda.read_text(encoding='utf8').splitlines()) if guarda.exists() else set()
    ids = {}
    for t in (jogo / 'mods/.index').glob('*.toml'):
        try: d = tomllib.loads(t.read_text(encoding='utf8')); ids[d['filename']] = d.get('update', {}).get('curseforge', {}).get('file-id')
        except (tomllib.TOMLDecodeError, KeyError): pass
    linhas = [l for l in ler() if l[3].startswith('mods/')]; la = {p.name: p for p in (jogo / 'mods').glob('*.jar')}
    nossos = {l[1] for l in linhas} | {sha(p.read_bytes()) for p in (R / 'arquivos/mods').glob('*.jar')}
    por_raiz = {raiz(nome(l)): l for l in linhas}; meus = {}
    for n, p in sorted(la.items()):
        if raiz(n) not in fora and sha(p.read_bytes()) not in nossos: meus[n] = p
    itens = [('troca' if raiz(n) in por_raiz else 'entra', n) for n in meus]
    itens += [('sai', nome(l)) for l in linhas if raiz(nome(l)) not in {raiz(n) for n in la} and raiz(nome(l)) not in fora]
    if not itens: print('A instancia e o pacote tem os mesmos mods.'); return
    for i, (o, n) in enumerate(itens, 1): print(f'  {i:3} {o:6} {n}' + (f'   (hoje: {nome(por_raiz[raiz(n)])})' if o == 'troca' else ''))
    r = input('Quais levar? Numeros separados por espaco, "tudo", ou "nunca 3 5" para nao mostrar mais: ').strip().lower()
    nums = [int(x) for x in re.findall(r'\d+', r)] if r != 'tudo' else range(1, len(itens) + 1)
    if any(not 1 <= i <= len(itens) for i in nums): raise Erro('Numero fora da lista')
    if r.startswith('nunca'):
        guarda.write_text('\n'.join(sorted(fora | {raiz(itens[i - 1][1]) for i in nums})) + '\n', encoding='utf8'); return
    for i in nums:
        o, n = itens[i - 1]
        if o == 'sai': remover(n)
        elif ids.get(n): f = ids[n]; adicionar(f'https://edge.forgecdn.net/files/{f // 1000}/{f % 1000}/{urllib.parse.quote(n)}')
        else: adicionar(str(meus[n]))

# ---- Conferir e publicar -----------------------------------------------------------------------------------------------

def leva(z):
    """(mods que o JAR traz, mods que ele exige), contando os JARs guardados dentro dele."""
    ns = set(z.namelist()); traz, pede = set(), []
    if 'META-INF/neoforge.mods.toml' in ns:
        t = z.read('META-INF/neoforge.mods.toml').decode('utf8', 'replace')
        try: d = tomllib.loads(t.lstrip('\ufeff'))
        except tomllib.TOMLDecodeError: d = {'mods': [{'modId': x} for x in re.findall(r'(?ms)^\s*\[\[mods\]\].*?^\s*modId\s*=\s*["\']([\w-]+)', t)]}
        traz = {m['modId'] for m in d.get('mods', []) if 'modId' in m}
        for m, ds in (d.get('dependencies') or {}).items() if isinstance(d.get('dependencies'), dict) else ():
            for x in ds if isinstance(ds, list) else ():
                if m in traz and x.get('type', 'required' if x.get('mandatory') else 'optional').lower() == 'required' and x.get('side', 'BOTH').upper() != 'SERVER': pede.append((m, x.get('modId')))
    for n in ns:
        if n.startswith('META-INF/') and n.endswith('.jar'):
            with zipfile.ZipFile(io.BytesIO(z.read(n))) as d: a, b = leva(d); traz |= {('dentro', x) if isinstance(x, str) else x for x in a}; pede += b
    return traz, pede

def conferir(pasta):
    quem, dentro, pede, erros = {}, {'minecraft', 'neoforge', 'java'}, [], []
    for p in sorted((pathlib.Path(pasta) / 'mods').glob('*.jar')):
        try:
            with zipfile.ZipFile(p) as z: a, b = leva(z)
        except zipfile.BadZipFile: erros.append(f'{p.name} esta quebrado'); continue
        for m in a:
            if isinstance(m, tuple): dentro.add(m[1])
            elif m in quem: erros.append(f'duas versoes do mesmo mod ({m}): {quem[m]} e {p.name}. Tire uma')
            else: quem[m] = p.name
        pede += [(p.name, m, x) for m, x in b]
    if not quem: raise Erro(f'Nenhum mod em {pasta}')
    for n, m, x in pede:
        if x not in quem and x not in dentro: erros.append(f'{n} precisa do mod "{x}", que nao esta no pacote')
    if erros: raise Erro('\n'.join(erros))
    print(f'{len(quem)} mods, nenhum repetido e nenhum faltando')

def roda(*a, ok=True):
    try: r = subprocess.run(a, cwd=R, capture_output=True, text=True, encoding='utf8')
    except FileNotFoundError: raise Erro(f'Falta instalar o {a[0]}' + (': https://cli.github.com' if a[0] == 'gh' else ''))
    if ok and r.returncode: raise Erro(f"{' '.join(a[:3])}: {(r.stderr or r.stdout).strip()}")
    return r.stdout.strip()

def anexos():
    """Envia os arquivos nossos. O nome leva a assinatura, entao nunca e preciso trocar um que ja esta la."""
    usados = {urllib.parse.unquote(l[4].rsplit('/', 1)[1]) for l in ler() if l[4].startswith(ANEXO)}
    fila = [p for p in sorted(ANEXOS.glob('*')) if p.name in usados] if ANEXOS.exists() else []
    if not fila: return
    tem = set(roda('gh', 'release', 'view', TAG, '--repo', REPO, '--json', 'assets', '--jq', '.assets[].name').splitlines())
    for p in fila:
        if p.name not in tem: print(f'  enviando {p.name}...'); roda('gh', 'release', 'upload', TAG, str(p), '--repo', REPO)
    shutil.rmtree(ANEXOS)

def publicar(teste=False):
    ramo = roda('git', 'rev-parse', '--abbrev-ref', 'HEAD')
    if ramo != 'main' and not teste: raise Erro(f'Voce esta no ramo {ramo}. Para publicar, volte para a main')
    anexos()
    roda('git', 'add', '-A', '--', 'downloads.tsv', 'arquivos', 'CREDITOS.md', 'servidor')
    if roda('git', 'diff', '--cached', '--name-only'): roda('git', 'commit', '-m', 'Pacote: ' + resumo())
    if teste:
        roda('git', 'push', '--force', 'origin', 'HEAD:refs/heads/teste')
        print(f'Enviado so para o canal de teste. Em uns minutos, quem tiver floodborn/manifesto_url.txt com\n  https://raw.githubusercontent.com/{REPO}/teste/manifesto.txt\nrecebe. Para todo mundo receber: publicar.')
    else:
        roda('git', 'pull', '--rebase', 'origin', 'main'); roda('git', 'push', 'origin', 'main')
        print('Enviado. O GitHub confere, liga um servidor de prova e so entao libera para os jogadores e para o servidor.')
    print(f'Acompanhe: https://github.com/{REPO}/actions')

def resumo():
    antes = {l.split('\t')[3] for l in roda('git', 'show', 'HEAD:downloads.tsv').splitlines() if l.count('\t') > 3}; agora = {l[3] for l in ler()}
    n = lambda s: ', '.join(sorted(x.rsplit('/', 1)[1] for x in s))
    e, s = agora - antes, antes - agora
    t = '; '.join(x for x in (e and 'entra ' + n(e), s and 'sai ' + n(s)) if x) or 'ajustes'
    return t if len(t) < 200 else f'{len(e)} entram, {len(s)} saem'

# ---- Portas de entrada -------------------------------------------------------------------------------------------------

def menu():
    ops = [('Por ou trocar um mod (link ou arquivo)', lambda: adicionar(input('Link ou arquivo (pode arrastar para ca): '))),
           ('Tirar um mod', lambda: remover(input('Nome: '))), ('Atualizar um mod', lambda: atualizar(input('Nome: '))), ('Ver o que tem versao mais nova', novidades),
           ('Comparar com uma instancia do Prism', instancia), ('Publicar so para o canal de teste', lambda: publicar(True)), ('PUBLICAR para todo mundo', publicar)]
    while True:
        muda = roda('git', 'status', '--porcelain', '--', 'downloads.tsv', 'arquivos')
        print('\nFLOODBORN' + (f': {resumo()} (ainda nao publicado)' if muda else '')); [print(f'  {i} {t}') for i, (t, _) in enumerate(ops, 1)]; print('  0 Sair')
        r = input('> ').strip()
        if r in ('0', ''): return
        try: ops[int(r) - 1][1]()
        except Erro as e: print(f'\nNao deu: {e}')
        except (ValueError, IndexError): print('Escolha um numero da lista.')

def main(a):
    tela = '--so-tela' in a; teste = '--teste' in a; a = [x for x in a if x not in ('--so-tela', '--teste')]
    if not a: return menu()
    que, resto = a[0], a[1:]
    muitos = [y.strip() for x in resto for y in (x.split(',') if not pathlib.Path(x).exists() else [x]) if y.strip()]
    # Arquivos arrastados para cima do ATUALIZAR.bat.
    if pathlib.Path(que).is_file(): [adicionar(x, tela) for x in a]; return menu()
    if que in ('adicionar', 'remover', 'atualizar'):
        if not muitos: raise Erro('Faltou dizer qual')
        for x in muitos: print(x); adicionar(x, tela) if que == 'adicionar' else {'remover': remover, 'atualizar': atualizar}[que](x)
    elif que == 'instancia': instancia(*resto[:1])
    elif que == 'conferir' and resto: conferir(resto[0])
    elif que == 'publicar': publicar(teste)
    elif que in ('novidades', 'anexos'): globals()[que]()
    elif que == 'resumo': print(resumo())
    else: sys.exit(__doc__)

if __name__ == '__main__':
    for s in (sys.stdout, sys.stderr): s.reconfigure(encoding='utf8', errors='replace')
    try: main(sys.argv[1:])
    except Erro as e: sys.exit(f'Nao deu: {e}')
    except (KeyboardInterrupt, EOFError): sys.exit(1)
