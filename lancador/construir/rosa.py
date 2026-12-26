"""Desenha a rosa dos ventos do launcher, ponto a ponto. Uso: python3 construir/rosa.py  (precisa de Pillow)
Sai em tela/arte: icone.png (64 x 64 pontos, ampliado), icone-32.png e icone.ico, com desenhos proprios para os tamanhos pequenos do Windows."""
import io, math, pathlib, struct
from PIL import Image
AQUI = pathlib.Path(__file__).resolve().parent
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
rampa = lambda *c: [hx(x) for x in c]
# Do escuro ao claro. O latao e o contorno sao os do titulo.
LATAO = rampa('3d2409', '5e3a10', '7d5418', 'a5742a', 'c8a040', 'e3c65f', 'f6e795', 'fffbd6')
MAR = rampa('071a2b', '0a2438', '0e3148', '134059', '1a536c', '26708a')
OSSO = rampa('7a6345', 'a08560', 'c6ad82', 'e2d0a6', 'f5ebcd', 'fffdf0')
SOMBRA = rampa('2e1c12', '452b1a', '5c3b24', '755032', '8f6844')
RUBI = rampa('3c0711', '6a0d1a', '9c1a26', 'cc3034', 'ec5a4c', 'ffa58a')
RUBI_E = rampa('2a050d', '470912', '66101b', '841a24', 'a3282e')
PETROLEO = rampa('0d3a40', '165a5c', '23807a', '3fa898', '7fd3bb', 'c4f3dc')
PETROLEO_E = rampa('08262c', '0e3b41', '155055', '1e686a', '2b8080')
TINTA = hx('1a0f07')

def ruido(x, y, s=0):
    n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535

def tom(r, k, x, y, grao=.5):
    """Escolhe a cor da rampa. A trama de xadrez e o grao dao a textura."""
    k = k * (len(r) - 1) + ((x + y) % 2 - .5) * .45 + (ruido(x, y, 5) - .5) * grao
    return r[max(0, min(len(r) - 1, round(k)))]

def desenhar(n):
    """n = lado em pontos. Abaixo de 40 some o que viraria sujeira."""
    im = {}; R = n / 2 - 1; m = (n - 1) / 2; fino = n >= 40
    aro = max(2.0, R * .185); dentro = R - aro
    # Raio de cada ponta e meia largura no ombro.
    pontas = [(45, dentro * (.93 if fino else .86), R * (.185 if fino else .20), 'd')] if n >= 24 else []
    pontas += [(0, R * (1.0 if fino else .98), R * (.215 if fino else .26), 'c')]
    for y in range(n):
        for x in range(n):
            dx, dy = x - m, y - m; d = math.hypot(dx, dy)
            if d > R + .35: continue
            luz = (-dx - dy) / (d * 1.4142 + 1e-6)          # 1 em cima e a esquerda
            if d > dentro:                                   # aro de latao, abaulado
                t = (d - dentro) / aro; k = .50 + .30 * luz * (1 if t > .5 else -1) * (.35 + abs(t - .5) * 1.5) + .16 * math.cos((t - .5) * math.pi)
                c = tom(LATAO, k, x, y, .7)
                if fino and abs(t - .5) < .17: c = tom(LATAO, .30 + .12 * luz, x, y, .5)   # sulco
                if d > R - .65: c = TINTA
                elif d < dentro + .8: c = hx('241406')
            else:                                            # mar profundo, com ondas e a sombra do aro
                onda = math.sin(y * .95 + math.sin(x * .33 + y * .12) * 1.7)
                k = .42 - .22 * (d / dentro) ** 2 + (.20 if onda > .80 else 0) - .10 * luz + .05
                if d > dentro - 2.2 and luz > -.2: k -= .25
                c = tom(MAR, k, x, y, .6)
            im[x, y] = c
    if fino:
        # Os oito rebites do aro e as oito perolas do fundo, espelhados para ficarem iguais dos quatro lados.
        def par(raio, graus): return round(m + .5 + raio * math.sin(math.radians(graus))) - m - .5, round(m + .5 - raio * math.cos(math.radians(graus))) - m - .5
        for g in (22.5, 67.5):
            for r, desenho in ((dentro + aro * .52, ((0, 0, LATAO[7]), (1, 0, LATAO[5]), (0, 1, LATAO[5]), (1, 1, LATAO[2]))), (dentro * .74, ((0, 0, OSSO[5]), (1, 0, OSSO[3]), (0, 1, OSSO[3]), (1, 1, OSSO[1])))):
                ax, ay = (round(abs(v) - .5) for v in par(r, g))
                for sx in (0, 1):
                    for sy in (0, 1):
                        x0 = int(m + .5) + ax if sx else int(m - .5) - ax; y0 = int(m + .5) + ay if sy else int(m - .5) - ay
                        x0 -= 0 if sx else 1; y0 -= 0 if sy else 1
                        for i in range(-1, 3):
                            for j in range(-1, 3):
                                if (i in (-1, 2)) != (j in (-1, 2)): im[x0 + i, y0 + j] = TINTA
                        for i, j, c in desenho: im[x0 + i, y0 + j] = c
    # Pontas facetadas: metade clara, metade escura, com quina, nervura e sombra no mar.
    for giro, L, W, tipo in pontas:
        corpo = {}
        for q in range(4):
            a = math.radians(giro + 90 * q); s, co = math.sin(a), math.cos(a)
            for y in range(n):
                for x in range(n):
                    dx, dy = x - m, y - m; u = dx * s - dy * co; v = dx * co + dy * s
                    if u < 0 or u > L: continue
                    ombro = W * 1.02; meia = W * u / ombro if u < ombro else W * (L - u) / (L - ombro)
                    if u > L - 3 and tipo == 'c' and fino: meia = max(meia, .6)
                    if abs(v) > meia + (.12 if tipo == 'c' else .25): continue
                    clara = v < 0 if q in (0, 3) else v > 0
                    if q == 0: clara = v < 0
                    if q == 1: clara = v < 0
                    if q == 2: clara = v > 0
                    if q == 3: clara = v > 0
                    norte = tipo == 'c' and q == 0
                    r = (RUBI if clara else RUBI_E) if norte else (OSSO if clara else SOMBRA) if tipo == 'c' else (PETROLEO if clara else PETROLEO_E)
                    beira = 1 - abs(v) / (meia + .01); k = (.50 if clara else .42) + .26 * (u / L - .4) + (.20 if clara else -.05) * (1 - beira)
                    if fino and abs(v) < .75 and u > ombro * .8: k += .26 if clara else -.18
                    if fino and tipo == 'c' and ruido(x // 2, y, 9) > .86: k -= .17                    # veios
                    corpo[x, y] = tom(r, k, x, y, .55)
        if fino:                                             # sombra caida
            for (x, y) in corpo:
                for o in ((1, 2), (1, 1)):
                    p = (x + o[0], y + o[1])
                    if p in im and p not in corpo and math.hypot(p[0] - m, p[1] - m) < dentro - .5: im[p] = MAR[0]
        for (x, y) in list(corpo):                           # contorno
            for o in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                p = (x + o[0], y + o[1])
                if p not in corpo and 0 <= p[0] < n and 0 <= p[1] < n: im[p] = TINTA
        im.update(corpo)
    r = R * (.155 if fino else .17)                          # cubo de latao com a pedra
    if n >= 20:
        for y in range(n):
            for x in range(n):
                dx, dy = x - m, y - m; d = math.hypot(dx, dy); l = -(dx + dy) / (r * 1.4142)
                if d <= r + 1: im[x, y] = TINTA
                if d <= r: im[x, y] = tom(LATAO, .58 + .36 * l, x, y, .3)
                if fino and d <= r * .62: im[x, y] = TINTA
                if fino and d <= r * .50: im[x, y] = RUBI[5 if l > .32 else 4 if l > .1 else 3 if l > -.2 else 2]
    fora = Image.new('RGBA', (n, n))
    for (x, y), c in im.items(): fora.putpixel((x, y), c + (255,))
    return fora

if __name__ == '__main__':
    grande = desenhar(64); grande.resize((512, 512), 0).save(AQUI / '../tela/arte/icone.png', optimize=True); desenhar(32).save(AQUI / '../tela/arte/icone-32.png', optimize=True)
    # Cada tamanho do .ico sai de um desenho que cabe nele por inteiro, para o ponto continuar quadrado.
    itens = []
    for lado, base in ((16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 64), (256, 64)):
        b = io.BytesIO(); (grande if base == 64 else desenhar(base)).resize((lado, lado), 0).save(b, 'PNG'); itens.append((lado, b.getvalue()))
    pos = 6 + 16 * len(itens); topo = struct.pack('<HHH', 0, 1, len(itens)); corpo = b''
    for lado, b in itens: topo += struct.pack('<BBBBHHII', lado % 256, lado % 256, 0, 0, 1, 32, len(b), pos + len(corpo)); corpo += b
    (AQUI / '../tela/arte/icone.ico').write_bytes(topo + corpo)
