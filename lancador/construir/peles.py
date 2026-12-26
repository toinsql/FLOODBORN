"""Desenha as skins piratas que vem no launcher (64x64, sem camada do jogo original). Escreve em tela/arte/peles/.   python3 construir/peles.py"""
import pathlib, random
from PIL import Image
SAI = pathlib.Path(__file__).resolve().parent.parent / 'tela/arte/peles'; SAI.mkdir(parents=True, exist_ok=True)
cor = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
VAZIO = (0, 0, 0, 0)

class Pele:
    def __init__(s, semente): s.i = Image.new('RGBA', (64, 64), VAZIO); s.r = random.Random(semente)
    def tom(s, c, f=9):
        d = s.r.choice((-f, -f // 2, 0, 0, f // 2, f)); return tuple(max(0, min(255, v + d)) for v in c[:3]) + (255,)
    def p(s, x, y, c): s.i.putpixel((x, y), c if c == VAZIO else c)
    def caixa(s, x, y, w, h, c, f=9):
        for a in range(x, x + w):
            for b in range(y, y + h): s.p(a, b, s.tom(c, f) if c != VAZIO else VAZIO)
    def cubo(s, u, v, w, h, d, c, f=9):
        """Pinta as seis faces de uma caixa do modelo."""
        s.caixa(u + d, v, 2 * w, d, c, f); s.caixa(u, v + d, 2 * (w + d), h, c, f)
    def faixa(s, u, v, w, h, d, de, ate, c, f=9): s.caixa(u, v + d + de, 2 * (w + d), ate - de, c, f)
    def frente(s, u, v, d, linhas, paleta, x0=0, y0=0):
        for y, l in enumerate(linhas):
            for x, k in enumerate(l):
                if k != ' ': s.p(u + d + x0 + x, v + d + y0 + y, s.tom(paleta[k], 4))
    def tras(s, u, v, w, d, linhas, paleta, x0=0, y0=0): s.frente(u + d + w, v, d, linhas, paleta, x0, y0)

CAB, CHA, TOR, CAS = (0, 0, 8, 8, 8), (32, 0, 8, 8, 8), (16, 16, 8, 12, 4), (16, 32, 8, 12, 4)
def braco(l): return [(40, 16, l, 12, 4), (32, 48, l, 12, 4)]
def manga(l): return [(40, 32, l, 12, 4), (48, 48, l, 12, 4)]
PER, BOT = [(0, 16, 4, 12, 4), (16, 48, 4, 12, 4)], [(0, 32, 4, 12, 4), (0, 48, 4, 12, 4)]

def fazer(nome, semente, *, pele, cabelo, olho, rosto, camisa, casaco=None, calca, bota, cinto='3a2414', fivela='e8b84a', luva=None, fina=False, chapeu=None, detalhes=None, barra=4, manga_ate=10):
    s, l = Pele(semente), 3 if fina else 4
    P, C, K, B = cor(pele), cor(cabelo), cor(camisa), cor(bota)
    s.cubo(*CAB, P, 5)
    s.caixa(8, 0, 8, 8, C); s.faixa(*CAB, 0, 2, C)                     # topo da cabeca
    s.caixa(0, 10, 8, 4, C); s.caixa(16, 10, 8, 4, C); s.caixa(24, 8, 8, 7, C)
    s.caixa(4, 12, 4, 3, P, 5); s.caixa(16, 12, 4, 3, P, 5)             # orelhas e bochecha
    pal = {'p': P, 'c': C, 'w': cor('f2efe6'), 'o': cor(olho), 'n': tuple(int(v * .82) for v in P[:3]), 'b': cor('8d4a3c'), 'x': cor('15110f'), 'd': tuple(int(v * .72) for v in C[:3]), 'g': cor('f2c14e'), 's': cor('b86f5a')}
    s.frente(0, 0, 8, rosto, pal)
    s.cubo(*TOR, K); s.faixa(*TOR, 9, 10, cor(cinto), 4); s.faixa(*TOR, 10, 12, cor(calca))
    s.caixa(16 + 4 + 3, 20 + 9, 2, 1, cor(fivela), 4)
    for b in braco(l): s.cubo(*b, K); s.faixa(*b, manga_ate, 12, cor(luva) if luva else P, 5); s.caixa(b[0] + 4 + l, b[1], l, 4, cor(luva) if luva else P, 5)
    for b in PER: s.cubo(*b, cor(calca)); s.faixa(*b, 12 - barra, 12, B); s.faixa(*b, 12 - barra, 13 - barra, tuple(min(255, v + 26) for v in B[:3]), 4); s.caixa(b[0] + 8, b[1], 4, 4, B)
    if casaco:
        J = cor(casaco)
        s.faixa(*CAS, 0, 12, J); s.caixa(20, 32, 8, 4, J); s.caixa(23, 36, 2, 9, VAZIO); s.caixa(22, 36, 1, 3, VAZIO); s.caixa(25, 36, 1, 3, VAZIO)
        for b in manga(l): s.faixa(*b, 0, manga_ate - 1, J); s.caixa(b[0] + 4, b[1], l, 4, J)
        for b in BOT: s.faixa(*b, 0, 6, J); s.caixa(b[0] + 5 if b[1] == 32 else b[0] + 4, b[1] + 4, 3, 6, VAZIO)
        for y in range(37, 45, 2): s.p(21, y, cor(fivela)); s.p(26, y, cor(fivela))
        for b in manga(l): s.faixa(*b, manga_ate - 3, manga_ate - 1, cor(fivela), 6)
    if chapeu: chapeu(s)
    if detalhes: detalhes(s, l)
    s.i.save(SAI / f'{nome}{"-fina" if fina else ""}.png')

def tricornio(c, fita, caveira=False):
    def f(s):
        s.caixa(40, 0, 8, 8, cor(c)); s.faixa(*CHA, 0, 3, cor(c)); s.faixa(*CHA, 2, 3, cor(fita), 5)
        if caveira: s.frente(32, 0, 8, [' ww ', ' ww '], {'w': cor('f2efe6')}, 2, 0)
    return f
def bandana(c, bola=None):
    def f(s):
        s.caixa(40, 0, 8, 8, cor(c)); s.faixa(*CHA, 0, 2, cor(c)); s.caixa(56 + 2, 10, 3, 4, cor(c))
        if bola:
            for x, y in ((41, 8), (44, 9), (47, 8), (35, 8), (50, 9), (53, 8), (42, 2), (46, 5), (43, 6)): s.p(x, y, cor(bola))
    return f

def barba(cor_, trancas=False):
    def f(s, l):
        s.caixa(40, 13, 8, 3, cor(cor_)); s.caixa(43, 13, 2, 1, VAZIO); s.caixa(20, 36, 8, 2, cor(cor_)); s.caixa(22, 38, 4, 2, cor(cor_))
        if trancas: s.p(41, 15, cor('f2c14e')); s.p(46, 15, cor('f2c14e'))
    return f
def listras(c, t=TOR):
    def f(s, l):
        for y in range(1, 9, 2): s.faixa(*t, y, y + 1, cor(c), 4)
        for b in braco(l):
            for y in range(1, 6, 2): s.faixa(*b, y, y + 1, cor(c), 4)
    return f
def ossos(s, l):
    w = {'w': cor('e9e4d4'), 'k': cor('2b2722')}
    s.frente(16, 16, 4, ['wwwwwwww', '   ww   ', ' wwwwww ', '   ww   ', ' wwwwww ', '   ww   ', '  wwww  '], w)
    for b in braco(l): s.frente(b[0], b[1], 4, ['w' * l] + [' w' + ' ' * (l - 2)] * 8 + ['w' * l], w)

normal = lambda sob='c', boca='pppbbppp': ['cccccccc', 'cccccccc', 'cppppppc', 'p' + sob * 2 + 'pp' + sob * 2 + 'p', 'pwoppowp', 'pppnnppp', boca, 'pppppppp']
fazer('capitao', 1, pele='d9a27c', cabelo='2a1c14', olho='3d5a3a', camisa='efe6d2', casaco='7d1f24', calca='3b3029', bota='241914', barra=6, rosto=['cccccccc', 'cccccccc', 'cppppppc', 'pccppccp', 'pwoppowp', 'cppnnppc', 'cccbbccc', 'cccccccc'], chapeu=tricornio('241a1c', 'e0a93b', True), detalhes=barba('2a1c14', True))
fazer('marujo', 2, pele='b97f58', cabelo='1d1613', olho='5b3a1e', camisa='f1ede1', calca='3a4f6d', bota='4a3222', rosto=normal(boca='ppwwwwpp'), chapeu=bandana('b3262b', 'f3ead7'), detalhes=listras('2f5b8c'), manga_ate=6)
fazer('corsaria', 3, pele='e8b893', cabelo='9c3f1d', olho='2f7a63', camisa='f3ead8', casaco='1f5058', calca='2c2a30', bota='5a3a22', barra=7, fina=True, rosto=['cccccccc', 'cccccccc', 'ccppppcc', 'cccppccc', 'cwoppowc', 'cppnnppc', 'cppsspgc', 'cppppppc'], chapeu=tricornio('15363c', 'e8b84a'), detalhes=lambda s, l: (s.caixa(32, 36, 8, 5, cor('9c3f1d')), s.caixa(56, 11, 8, 5, cor('9c3f1d')), s.caixa(52, 11, 4, 5, cor('9c3f1d')), s.caixa(32, 11, 4, 5, cor('9c3f1d'))))
fazer('artilheira', 4, pele='7a4a30', cabelo='1a1210', olho='c98a2b', camisa='d98a2f', calca='5b2a2a', bota='2a1c16', luva='3a2a20', fina=True, rosto=['cccccccc', 'cccccccc', 'cppppppc', 'xxxxxxxp', 'pwopxxxp', 'pppnnxpp', 'pppsspgp', 'pppppppp'], chapeu=bandana('274a3b'), detalhes=lambda s, l: (s.faixa(*CAS, 0, 1, cor('4a2f1b')), [s.p(20 + k, 36 + k, cor('4a2f1b')) for k in range(8)], [s.p(20 + k, 37 + k, cor('4a2f1b')) for k in range(8)], s.p(22, 38, cor('f2c14e')), s.p(25, 41, cor('f2c14e'))), manga_ate=5)
fazer('maldito', 5, pele='d8d2bf', cabelo='cfc8b2', olho='7dfcc6', camisa='26302f', casaco='2d4a47', calca='1f2523', bota='15191a', fivela='6fae95', rosto=['pppppppp', 'pppppppp', 'pppppppp', 'pxxppxxp', 'pxoppoxp', 'ppnxxnpp', 'xwxwxwxw', 'pwpwpwpw'], chapeu=tricornio('1c2f2e', '6fae95', True), detalhes=ossos, barra=5)
fazer('almirante', 6, pele='f0c9a6', cabelo='e6e0d2', olho='3f6ea8', camisa='f5f1e6', casaco='24386b', calca='f0ead9', bota='191516', barra=7, rosto=normal(boca='ppccccpp'), chapeu=tricornio('1b2747', 'f2c14e'), luva='f5f1e6', manga_ate=9)
