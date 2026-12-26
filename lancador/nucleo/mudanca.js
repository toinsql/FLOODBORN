'use strict';
// Quem ja jogava pelo Prism traz a instancia inteira: mundos, ajustes, mapas e mods, sem baixar 1 GB de novo. O Prism fica como estava.
const fsp = require('node:fs/promises'), path = require('node:path');
const rede = require('./rede'), lugares = require('./lugares');
const FORA = new Set(['logs', 'crash-reports', 'debug', '.mixin.out', '.cache']);

async function procurar(pastas = lugares.prism()) {
    const achadas = [];
    for (const d of pastas) {
        const cfg = await fsp.readFile(path.join(d, 'prismlauncher.cfg'), 'utf8').catch(() => '');
        const outra = cfg.match(/^InstanceDir=(.+)$/m)?.[1].trim().replace(/^"|"$/g, '').replace(/\\\\/g, '\\');
        const raiz = path.resolve(d, outra || 'instances');
        for (const n of await fsp.readdir(raiz).catch(() => [])) for (const m of ['minecraft', '.minecraft']) {
            const p = path.join(raiz, n, m), marca = await rede.existe(path.join(p, 'floodborn/versao.txt'));
            if (!marca) continue;
            const mundos = (await fsp.readdir(path.join(p, 'saves'), { withFileTypes: true }).catch(() => [])).filter(x => x.isDirectory()).length;
            achadas.push({ pasta: p, nome: n, mundos, usada: marca.mtimeMs });
        }
    }
    return achadas.sort((a, b) => b.usada - a.usada);
}

async function trazer(de, lugar, avanco = () => {}) {
    if (await rede.existe(path.join(lugar.jogo, 'floodborn/versao.txt'))) throw new Error('O FLOODBORN já está instalado aqui.');
    const itens = [];
    async function andar(rel) {
        for (const e of await fsp.readdir(path.join(de, rel), { withFileTypes: true })) {
            const r = path.join(rel, e.name);
            if (!rel && FORA.has(e.name) || e.isSymbolicLink()) continue;
            if (e.isDirectory()) await andar(r);
            else if (e.isFile() && e.name !== 'session.lock') { const s = await fsp.stat(path.join(de, r)); itens.push({ r, n: s.size, t: s.mtime }); }
        }
    }
    await andar('');
    // A marca de instalado vai por ultimo: se cair no meio, a proxima tentativa recomeca em vez de achar que terminou.
    const fim = path.join('floodborn', 'versao.txt'); itens.sort((a, b) => (a.r === fim) - (b.r === fim));
    const total = itens.reduce((s, i) => s + i.n, 0); let feito = 0;
    for (const i of itens) {
        const para = path.join(lugar.jogo, i.r);
        await fsp.mkdir(path.dirname(para), { recursive: true });
        await fsp.copyFile(path.join(de, i.r), para);
        // Com a mesma data o atualizador reconhece o arquivo sem reler um giga.
        await fsp.utimes(para, i.t, i.t).catch(() => {});
        avanco(feito += i.n, total);
    }
}

module.exports = { procurar, trazer };
