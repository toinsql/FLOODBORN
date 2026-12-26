import { SkinViewer, IdleAnimation, WalkingAnimation, WaveAnimation } from 'skinview3d';

const imagens = new Map();
export function carregar(url) {
    if (!imagens.has(url)) { const i = new Image(); i.src = url; imagens.set(url, i.decode().then(() => i)); if (imagens.size > 80) imagens.delete(imagens.keys().next().value); }
    return imagens.get(url);
}

/** So a cabeca, com a camada do chapeu. */
export function cara(c, url) { c.width = c.height = 8; if (url) carregar(url).then(i => { const g = c.getContext('2d'); g.clearRect(0, 0, 8, 8); g.drawImage(i, 8, 8, 8, 8, 0, 0, 8, 8); g.drawImage(i, 40, 8, 8, 8, 0, 0, 8, 8); }, () => {}); return c; }

/** Corpo inteiro de frente, parado: leve o bastante para uma grade cheia. */
export function corpo(c, url, fina) {
    c.width = 16; c.height = 32;
    carregar(url).then(i => {
        const g = c.getContext('2d'), l = fina ? 3 : 4, velha = i.height === 32, p = (...a) => g.drawImage(i, ...a);
        for (const k of [0, 1]) {
            p(k ? 40 : 8, 8, 8, 8, 4, 0, 8, 8);
            if (velha && k) break;
            const y = k * 16;
            p(20, 20 + y, 8, 12, 4, 8, 8, 12); p(44, 20 + y, l, 12, 4 - l, 8, l, 12); p(4, 20 + y, 4, 12, 4, 20, 4, 12);
            if (velha) { g.save(); g.scale(-1, 1); p(44, 20, l, 12, -12 - l, 8, l, 12); p(4, 20, 4, 12, -12, 20, 4, 12); g.restore(); }
            else { p(36 + k * 16, 52, l, 12, 12, 8, l, 12); p(20 - k * 16, 52, 4, 12, 8, 20, 4, 12); }
        }
    }, () => {});
    return c;
}

/** O boneco que gira. Um so para o programa inteiro: cada um gasta um contexto de video. */
export class Vitrine {
    constructor() {
        const v = this.v = new SkinViewer({ canvas: document.createElement('canvas'), width: 260, height: 400, zoom: .86, fov: 32 });
        v.animation = new IdleAnimation(); v.playerObject.rotation.y = -.45; v.controls.enableZoom = false; v.controls.enablePan = false; v.globalLight.intensity = 2.6; v.cameraLight.intensity = .9;
        v.canvas.setAttribute('aria-label', 'Sua skin em três dimensões. Arraste para girar.');
        this.volta = 0;
    }
    vestir(url, fina) {
        if (!url || this.url === url + fina) return;
        const antes = this.url; this.url = url + fina;
        this.v.loadSkin(url, { model: fina ? 'slim' : 'default' });
        // Skin nova: o boneco acena.
        if (antes) { this.v.animation = new WaveAnimation(); clearTimeout(this.volta); this.volta = setTimeout(() => { this.v.animation = new IdleAnimation(); }, 1700); }
    }
    andar(sim) { clearTimeout(this.volta); this.v.animation = sim ? new WalkingAnimation() : new IdleAnimation(); }
    tamanho(w, h) { if (w && h) this.v.setSize(w, h); }
    set ligada(x) { this.v.renderPaused = !x; }
    get canvas() { return this.v.canvas; }
}

/** Qualquer PNG de skin vira 64x64 (ou 64x32, das antigas). Devolve { b64, fina }. */
export async function ler(arquivo) {
    const i = await createImageBitmap(arquivo, { premultiplyAlpha: 'none' }).catch(() => { throw new Error('Esse arquivo não é uma imagem.'); });
    if (i.width < 64 || i.width % 64 || i.height !== i.width && i.height * 2 !== i.width) throw new Error('Isso não é uma skin: ela tem 64 por 64 pontos.');
    const c = new OffscreenCanvas(64, i.height * 64 / i.width), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(i, 0, 0, c.width, c.height);
    // Braco fino deixa vazia a coluna que sobra ao lado do braco.
    let fina = false; if (c.height === 64) { const d = g.getImageData(54, 20, 2, 12).data; fina = true; for (let k = 3; k < d.length; k += 4) if (d[k] > 20) fina = false; }
    const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x);
    return { b64: btoa(s), fina };
}
