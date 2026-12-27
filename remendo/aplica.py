# Refaz um JAR a partir do que ja esta publicado: copia o que nao mudou e poe o que veio no remendo.
import hashlib, json, sys, zlib
velho, remendo = open(sys.argv[1], 'rb').read(), zlib.decompress(open(sys.argv[2], 'rb').read())
cab, lit = remendo.split(b'\n', 1); cab = json.loads(cab); novo, p = [], 0
for de, n in cab['ops']:
    if de < 0: novo.append(lit[p:p + n]); p += n
    else: novo.append(velho[de:de + n])
novo = b''.join(novo)
if hashlib.sha512(novo).hexdigest() != cab['sha']: sys.exit('assinatura nao bate')
open(cab['nome'], 'wb').write(novo); print(cab['nome'])
