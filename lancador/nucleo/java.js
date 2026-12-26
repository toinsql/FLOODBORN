'use strict';
// O Java do proprio Minecraft, baixado da Mojang. Ninguem precisa instalar nada.
const fsp = require('node:fs/promises'), path = require('node:path');
const rede = require('./rede');
const { win, mac } = require('./lugares');
const INDICE = 'https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json';

const plataforma = () => win ? process.arch === 'arm64' ? 'windows-arm64' : process.arch === 'ia32' ? 'windows-x86' : 'windows-x64' : mac ? process.arch === 'arm64' ? 'mac-os-arm64' : 'mac-os' : 'linux';
const programa = (pasta, janela) => path.join(pasta, mac ? 'jre.bundle/Contents/Home/bin' : 'bin', win ? janela ? 'javaw.exe' : 'java.exe' : 'java');

/** Ha shader com § no nome: num Linux sem idioma UTF-8 o Java nem consegue escrever o arquivo. */
function ambiente() {
    const e = { ...process.env };
    if (!win && !mac && !/utf-?8/i.test(e.LC_ALL || e.LC_CTYPE || e.LANG || '')) e.LC_ALL = 'C.UTF-8';
    return e;
}

async function garantir(lugar, componente, avanco) {
    const pasta = path.join(lugar.java, componente), marca = path.join(pasta, 'versao.txt');
    const tem = (await fsp.readFile(marca, 'utf8').catch(() => '')).trim();
    let achado;
    try { achado = (await rede.json(INDICE))[plataforma()]?.[componente]?.[0]; }
    catch (e) { if (tem) return pasta; throw e; }
    if (!achado) throw new Error('A Mojang não publica o Java do Minecraft para este sistema.');
    if (tem === achado.version.name) return pasta;
    const { files } = await rede.json(achado.manifest.url);
    const itens = [], raiz = path.resolve(pasta);
    const dentro = n => { const p = path.resolve(raiz, n); if (!p.startsWith(raiz + path.sep)) throw new Error('Caminho recusado: ' + n); return p; };
    for (const [nome, f] of Object.entries(files)) {
        if (f.type === 'directory') await fsp.mkdir(dentro(nome), { recursive: true });
        else if (f.type === 'file') itens.push({ url: f.downloads.raw.url, para: dentro(nome), sha1: f.downloads.raw.sha1, tamanho: f.downloads.raw.size, roda: f.executable });
    }
    // Versao nova por cima da velha: arquivo do mesmo tamanho pode ter mudado por dentro.
    if (tem) for (const i of itens) if (await rede.assinatura(i.para).catch(() => '') !== i.sha1) await fsp.rm(i.para, { force: true });
    await rede.lista(itens, { avanco });
    if (!win) {
        for (const i of itens) if (i.roda) await fsp.chmod(i.para, 0o755);
        for (const [nome, f] of Object.entries(files)) if (f.type === 'link') { const p = dentro(nome); await fsp.mkdir(path.dirname(p), { recursive: true }); await fsp.rm(p, { force: true }); await fsp.symlink(f.target, p); }
    }
    await rede.escrever(marca, achado.version.name);
    return pasta;
}

module.exports = { garantir, programa, ambiente };
