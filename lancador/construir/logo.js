'use strict';
// Desenha o letreiro em blocos (tela/arte/logo.png). Uso: node construir/logo.js   (precisa do Playwright com Chromium)
const path = require('node:path'), fs = require('node:fs'), { buildSync } = require('esbuild');
const LETRAS = {
    F: ['XXXXX', 'XXXXX', 'XX...', 'XXXX.', 'XXXX.', 'XX...', 'XX...', 'XX...'], L: ['XX...', 'XX...', 'XX...', 'XX...', 'XX...', 'XX...', 'XXXXX', 'XXXXX'],
    O: ['XXXXXX', 'XXXXXX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XXXXXX', 'XXXXXX'], D: ['XXXX..', 'XXXXX.', 'XX.XXX', 'XX..XX', 'XX..XX', 'XX.XXX', 'XXXXX.', 'XXXX..'],
    B: ['XXXXX.', 'XXXXXX', 'XX..XX', 'XXXXX.', 'XXXXXX', 'XX..XX', 'XXXXXX', 'XXXXX.'], R: ['XXXXXX', 'XXXXXX', 'XX..XX', 'XXXXXX', 'XXXXX.', 'XX.XX.', 'XX..XX', 'XX..XX'],
    N: ['XX..XX', 'XXX.XX', 'XXXXXX', 'XXXXXX', 'XX.XXX', 'XX..XX', 'XX..XX', 'XX..XX'],
};
const cena = `
import * as T from 'three';
const L = ${JSON.stringify(LETRAS)}, texto = 'FLOODBORN', FUNDO = 3.2;
let semente = 7; const r = () => (semente = semente * 16807 % 2147483647) / 2147483647;
const cenario = new T.Scene();
const casas = []; let x0 = 0;
for (const c of texto) { const g = L[c]; g.forEach((l, y) => [...l].forEach((k, x) => { if (k === 'X') casas.push([x0 + x, 7 - y]); })); x0 += g[0].length + 1; }
const tem = new Set(casas.map(c => c.join())), larg = x0 - 1;
// Cada bloco tem 4x4 pontos de pedra; as rachaduras atravessam a letra.
const N = 4, pos = [], cor = [];
function quad(a, b, c, d, k) { const v = Math.max(0, Math.min(1, k)); const q = new T.Color().setRGB(v, v * .985, v * .955, T.SRGBColorSpace); for (const p of [a, b, c, a, c, d]) { pos.push(...p); cor.push(q.r, q.g, q.b); } }
const racha = new Set();
let andado = 0; for (let n = 0; n < 34; n++) { let [cx, cy] = casas[Math.floor(r() * casas.length)]; cx = cx * N + Math.floor(r() * N); cy = cy * N + Math.floor(r() * N); for (let k = 0; k < 7 + r() * 6; k++) { racha.add(cx + ',' + cy); r() < .5 ? cx += r() < .5 ? 1 : -1 : cy += r() < .5 ? 1 : -1; } }
for (const [x, y] of casas) {
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const gx = x * N + i, gy = y * N + j, a = x + i / N, b = y + j / N, s = 1 / N;
        let k = .60 + .13 * (gy / (8 * N)) + (Math.floor(r() * 4) - 1.5) * .035;
        if (racha.has(gx + ',' + gy)) k -= .20; else if (racha.has(gx + ',' + (gy + 1))) k += .07;
        // Quina clara em cima e a esquerda, escura embaixo.
        if (j === N - 1 && !tem.has(x + ',' + (y + 1))) k += .20; if (i === 0 && !tem.has((x - 1) + ',' + y)) k += .10;
        if (j === 0 && !tem.has(x + ',' + (y - 1))) k -= .13; if (i === N - 1 && !tem.has((x + 1) + ',' + y)) k -= .07;
        quad([a, b, 0], [a + s, b, 0], [a + s, b + s, 0], [a, b + s, 0], k);
    }
    const lado = (p, q, base) => { for (let i = 0; i < N; i++) for (let z = 0; z < 8; z++) { const f = t => p.map((v, m) => v + (q[m] - v) * t), a = f(i / N), b = f((i + 1) / N), za = -FUNDO * z / 8, zb = -FUNDO * (z + 1) / 8; quad([...a, za], [...b, za], [...b, zb], [...a, zb], base - z * .006 + (Math.floor(r() * 3) - 1) * .022); } };
    if (!tem.has(x + ',' + (y - 1))) lado([x, y], [x + 1, y], .235);
    if (!tem.has((x - 1) + ',' + y)) lado([x, y], [x, y + 1], .33);
    if (!tem.has((x + 1) + ',' + y)) lado([x + 1, y], [x + 1, y + 1], .30);
    if (!tem.has(x + ',' + (y + 1))) lado([x, y + 1], [x + 1, y + 1], .85);
}
const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cor, 3));
const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); m.position.set(-larg / 2, -4, 0);
const grupo = new T.Group(); grupo.add(m); grupo.rotation.x = -.46; cenario.add(grupo);
const W = 1600, H = 420, cam = new T.PerspectiveCamera(16, W / H, 1, 400); cam.position.set(0, -2, 57); cam.lookAt(0, -.75, 0);
const w = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); w.setPixelRatio(2); w.setSize(W, H); document.body.append(w.domElement); w.render(cenario, cam);
window.imagem = w.domElement.toDataURL();
`;
(async () => {
    const js = buildSync({ stdin: { contents: cena, resolveDir: path.join(__dirname, '..') }, bundle: true, write: false, format: 'iife' }).outputFiles[0].text;
    const nav = await require('playwright').chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await nav.newPage();
    p.on('pageerror', e => console.error(e)); await p.setContent('<body></body>'); await p.addScriptTag({ content: js });
    // Corta a sobra e reduz para metade com suavizacao.
    const png = await p.evaluate(async () => { const i = new Image(); i.src = window.imagem; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = 0, e = c.height, f = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, y); f = Math.max(f, y); } const o = document.createElement('canvas'), w = b - a + 1, h = f - e + 1; o.width = 1200; o.height = Math.round(1200 * h / w); const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, a, e, w, h, 0, 0, o.width, o.height); return o.toDataURL().split(',')[1]; });
    fs.writeFileSync(path.join(__dirname, '../tela/arte/logo.png'), Buffer.from(png, 'base64')); await nav.close();
})();
