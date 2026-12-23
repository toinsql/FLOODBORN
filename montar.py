"""Junta downloads.tsv e a pasta arquivos/ em manifesto.txt. O GitHub roda isto sozinho a cada mudanca."""
import hashlib, pathlib, time, urllib.parse
R = pathlib.Path(__file__).resolve().parent
RAW = 'https://raw.githubusercontent.com/toinsql/FLOODBORN/main/arquivos/'
# Regra do pacote vale sempre; preferencia so entra na primeira vez e nunca passa por cima do que a pessoa mudou.
PREFERENCIA = ('options.txt', 'config/iris', 'config/sodium', 'config/voicechat', 'config/entityculling.json', 'config/jade/', 'config/create_submarine_client_state.json', 'config/create_submarine-client.toml', 'resourcepacks/', 'shaderpacks/')
linhas = {}
for l in (R / 'downloads.tsv').read_text(encoding='utf8').splitlines():
    if l.strip(): c = l.split('\t'); linhas[c[3]] = c
for p in sorted((R / 'arquivos').rglob('*')):
    if not p.is_file() or p.name == '.gitkeep': continue
    rel = p.relative_to(R / 'arquivos').as_posix(); b = p.read_bytes()
    linhas[rel] = ['inicial' if rel.startswith(PREFERENCIA) or '-client.' in rel else 'sempre', hashlib.sha512(b).hexdigest(), str(len(b)), rel, RAW + urllib.parse.quote(rel)]
corpo = ''.join('\t'.join(linhas[k]) + '\n' for k in sorted(linhas))
alvo = R / 'manifesto.txt'
velho = alvo.read_text(encoding='utf8').split('\n', 1) if alvo.exists() else ['', '']
if velho[1] != corpo:
    alvo.write_text('floodborn\t1\t' + time.strftime('%Y.%m.%d-%H%M', time.gmtime()) + '\n' + corpo, encoding='utf8', newline='\n')
print(len(linhas), 'arquivos no manifesto')
