"""Junta downloads.tsv e a pasta arquivos/ em manifesto.txt. O GitHub roda isto sozinho a cada mudanca."""
import hashlib, pathlib, re, subprocess, sys, time, urllib.parse
R = pathlib.Path(__file__).resolve().parent
RAW = 'https://raw.githubusercontent.com/toinsql/FLOODBORN/'
# Regra do pacote vale sempre; preferencia so entra na primeira vez e nunca passa por cima do que a pessoa mudou.
PREFERENCIA = ('options.txt', 'config/iris', 'config/sodium', 'config/voicechat', 'config/entityculling.json', 'config/jade/', 'config/create_submarine_client_state.json', 'config/create_submarine-client.toml', 'resourcepacks/', 'shaderpacks/')

def git(*a): return subprocess.run(['git', '-c', 'core.quotepath=off', *a], cwd=R, capture_output=True, text=True, encoding='utf8').stdout

def commits():
    """Arquivo -> commit que o deixou como esta. O endereco com o commit nunca muda de conteudo: quem baixa no meio de uma publicacao, ou pega a copia
    guardada do GitHub (cinco minutos), recebe sempre o arquivo que o manifesto pede. Arquivo ainda sem commit fica de fora."""
    onde, atual = {}, None
    for l in git('log', '--format=@%H', '--name-only', '--', 'arquivos', 'atualizador.jar').splitlines():
        if re.fullmatch('@[0-9a-f]{40}', l): atual = l[1:]
        elif l: onde.setdefault(l, atual)
    for l in git('status', '--porcelain', '--untracked-files=all', '--', 'arquivos', 'atualizador.jar').splitlines(): onde.pop(l[3:].strip('"'), None)
    return onde

def recados():
    """Linhas com #: os atualizadores antigos pulam, o servidor.jar le."""
    tela = [l.strip() for l in (R / 'servidor/so_tela.txt').read_text(encoding='utf8').splitlines() if l.strip() and not l.startswith('#')]
    return '#neoforge\t' + (R / 'servidor/neoforge.txt').read_text(encoding='utf8').strip() + '\n' + ''.join(f'#servidor-sem\t{t}\n' for t in tela)

def main():
    linhas, onde, erros = {}, commits(), []
    for n, l in enumerate((R / 'downloads.tsv').read_text(encoding='utf8').splitlines(), 1):
        if not l.strip(): continue
        c = l.split('\t')
        if len(c) != 5 or c[0] not in ('sempre', 'inicial') or not re.fullmatch('[0-9a-f]{128}', c[1]) or not c[2].isdigit(): erros.append(f'downloads.tsv, linha {n}: formato errado. Use o formulario ou o pacote.py em vez de escrever a mao.'); continue
        if c[3] in linhas: erros.append(f'downloads.tsv, linha {n}: {c[3]} aparece duas vezes')
        linhas[c[3]] = c
    def nosso(p, rel, modo):
        b = p.read_bytes(); aqui = p.relative_to(R).as_posix()
        return [modo, hashlib.sha512(b).hexdigest(), str(len(b)), rel, RAW + onde.get(aqui, 'main') + '/' + urllib.parse.quote(aqui)]
    for p in sorted((R / 'arquivos').rglob('*')):
        if not p.is_file() or p.name == '.gitkeep': continue
        rel = p.relative_to(R / 'arquivos').as_posix()
        if rel in linhas: erros.append(f'{rel} esta em arquivos/ e tambem em downloads.tsv: tire de um dos dois')
        linhas[rel] = nosso(p, rel, 'inicial' if rel.startswith(PREFERENCIA) or '-client.' in rel else 'sempre')
    linhas['floodborn/atualizador.jar'] = nosso(R / 'atualizador.jar', 'floodborn/atualizador.jar', 'proprio')
    if erros: print('\n'.join('ERRO: ' + e for e in erros)); sys.exit(1)
    corpo = recados() + ''.join('\t'.join(linhas[k]) + '\n' for k in sorted(linhas))
    alvo = R / 'manifesto.txt'
    velho = alvo.read_text(encoding='utf8').split('\n', 1) if alvo.exists() else ['', '']
    if velho[1] != corpo:
        alvo.write_text('floodborn\t1\t' + time.strftime('%Y.%m.%d-%H%M', time.gmtime()) + '\n' + corpo, encoding='utf8', newline='\n')
    print(len(linhas), 'arquivos no manifesto')

if __name__ == '__main__': main()
