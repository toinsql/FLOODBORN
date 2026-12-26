"""Letra do launcher: a Monocraft (SIL OFL 1.1, Idrees Hassan) com largura propria para cada letra, como no jogo, e so com os sinais usados aqui.

    python3 construir/fonte.py Monocraft.ttf      (pip install fonttools brotli)
"""
import pathlib, sys
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

f = TTFont(sys.argv[1])
o = subset.Options(); o.layout_features = []; o.name_IDs = ['*']; o.glyph_names = False
s = subset.Subsetter(o); s.populate(unicodes=[*range(0x20, 0x7f), *range(0xa0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026]); s.subset(f)
gs, cmap, hmtx, glyf = f.getGlyphSet(), f.getBestCmap(), f['hmtx'], f['glyf']
b = BoundsPen(gs); gs[cmap[ord('H')]].draw(b); P = (b.bounds[3] - b.bounds[1]) // 7  # tamanho de um ponto
print('ponto', P, 'altura', b.bounds)

def pontos(casas):
    p = TTGlyphPen(None)
    for x, y in casas:
        a, c = x * P, y * P; p.moveTo((a, c)); p.lineTo((a, c + P)); p.lineTo((a + P, c + P)); p.lineTo((a + P, c)); p.closePath()
    return p.glyph()

# Numa fonte de largura fixa o i e o l ganham pes que o jogo nao tem.
haste = [(0, y) for y in range(5)]
novas = {'i': haste + [(0, 6)], 'l': [(0, y) for y in range(1, 7)] + [(1, 0)], 'í': [(1, y) for y in range(5)] + [(1, 6), (2, 7)], '.': [(0, 0)], '!': [(0, 0)] + [(0, y) for y in range(2, 7)], ':': [(0, 0), (0, 4)], "'": [(0, 6), (0, 5)], ',': [(0, 0), (0, -1)]}
for cod, nome in cmap.items():
    c = chr(cod)
    if c in novas:
        glyf[nome] = pontos(novas[c]); larg = max(x for x, _ in novas[c]) + 2
        hmtx[nome] = (larg * P, 0); continue
    b = BoundsPen(gs); gs[nome].draw(b)
    if not b.bounds: hmtx[nome] = (4 * P, 0); continue
    t = TTGlyphPen(None); gs[nome].draw(TransformPen(t, (1, 0, 0, 1, -b.bounds[0], 0)) if False else __import__('fontTools.pens.filterPen', fromlist=['x']).DecomposingFilterPen(TransformPen(t, (1, 0, 0, 1, -b.bounds[0], 0)), gs))
    hmtx[nome] = (round(b.bounds[2] - b.bounds[0]) + P, 0); glyf[nome] = t.glyph()
for t in ('GSUB', 'GPOS', 'post'):
    if t in f and t != 'post': del f[t]
f['post'].isFixedPitch = 0; f['OS/2'].panose.bProportion = 0
for n in f['name'].names:
    if n.nameID in (1, 3, 4, 16): n.string = 'Marujo Pixel'
    elif n.nameID == 6: n.string = 'MarujoPixel'
f.flavor = 'woff2'
f.save(pathlib.Path(__file__).resolve().parent.parent / 'tela/arte/marujo.woff2')
