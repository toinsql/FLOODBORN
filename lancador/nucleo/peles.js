'use strict';
// O guarda-roupa. A skin escolhida vira config/tpirateswg/pele.png, que o mod le ao abrir e manda ao servidor: todos veem.
const fsp = require('node:fs/promises'), path = require('node:path'), crypto = require('node:crypto');
const rede = require('./rede');
/** O mesmo limite do mod (FbSkins.valid). */
const LIMITE = 24000;
const resumo = b => crypto.createHash('sha1').update(b).digest('hex');

/** PNG de 64x64 ou 64x32, do tamanho que o mod aceita. */
function vale(b) {
    if (!Buffer.isBuffer(b) || b.length < 60 || b.length > LIMITE || b.readUInt32BE(0) !== 0x89504e47) return false;
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    return w === 64 && (h === 64 || h === 32);
}

const alvo = lugar => ({ png: path.join(lugar.jogo, 'config/tpirateswg/pele.png'), fina: path.join(lugar.jogo, 'config/tpirateswg/pele_fina.txt'), marca: path.join(lugar.raiz, 'vestida.json') });

class Peles {
    constructor(lugar, prontas) { this.lugar = lugar; this.pasta = path.join(lugar.raiz, 'peles'); this.indice = path.join(this.pasta, 'peles.json'); this.prontas = prontas; this.lista = []; }
    async ler() {
        this.lista = [];
        for (const n of (await fsp.readdir(this.prontas).catch(() => [])).filter(n => n.endsWith('.png')).sort()) {
            const id = n.slice(0, -4).replace(/-fina$/, '');
            this.lista.push({ id, nome: { capitao: 'Capitão', marujo: 'Marujo', corsaria: 'Corsária', artilheira: 'Artilheira', maldito: 'Maldito', almirante: 'Almirante' }[id] || id, fina: n.endsWith('-fina.png'), pronta: true, png: await fsp.readFile(path.join(this.prontas, n)) });
        }
        const ordem = ['capitao', 'corsaria', 'marujo', 'artilheira', 'maldito', 'almirante'];
        this.lista.sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));
        for (const p of await rede.lerJson(this.indice, [])) { const png = await fsp.readFile(path.join(this.pasta, p.id + '.png')).catch(() => null); if (png && vale(png)) this.lista.push({ ...p, png }); }
        return this;
    }
    get(id) { return this.lista.find(p => p.id === id) || null; }
    minhas() { return this.lista.filter(p => !p.pronta); }
    gravar() { return rede.escrever(this.indice, JSON.stringify(this.minhas().map(({ png, ...p }) => p), null, 1)); }
    /** A mesma imagem nao entra duas vezes: so muda o nome e o braco. */
    async guardar(png, nome, fina) {
        if (!vale(png)) throw new Error('A skin precisa ser um PNG de 64 por 64 pontos.');
        const id = resumo(png).slice(0, 16), velha = this.get(id);
        if (velha) { velha.fina = !!fina; if (nome) velha.nome = nome; }
        else { await rede.escrever(path.join(this.pasta, id + '.png'), png); this.lista.push({ id, nome: String(nome || 'Minha skin').slice(0, 24), fina: !!fina, png }); }
        await this.gravar();
        return this.get(id);
    }
    async apagar(id) { const p = this.get(id); if (!p || p.pronta) return; this.lista = this.lista.filter(x => x !== p); await fsp.rm(path.join(this.pasta, id + '.png'), { force: true }); await this.gravar(); }
}

/** Poe a skin no jogo; nulo tira. Fica anotado o que foi posto, para saber depois se a pessoa trocou dentro do jogo. */
async function vestir(lugar, pele) {
    const a = alvo(lugar);
    if (pele && !vale(pele.png)) throw new Error('A skin escolhida não serve para o jogo.');
    if (pele) await rede.escrever(a.png, pele.png); else await fsp.rm(a.png, { force: true });
    if (pele?.fina) await rede.escrever(a.fina, 'braco fino'); else await fsp.rm(a.fina, { force: true });
    await rede.escrever(a.marca, JSON.stringify({ png: pele ? resumo(pele.png) : '', fina: !!pele?.fina }));
}

/** A skin que a pessoa pos por dentro do jogo desde a ultima vez, ou nulo. */
async function trocadaNoJogo(lugar) {
    const a = alvo(lugar), antes = await rede.lerJson(a.marca), png = await fsp.readFile(a.png).catch(() => null);
    if (!png || !vale(png)) return null;
    const fina = !!await rede.existe(a.fina);
    return antes && antes.png === resumo(png) && antes.fina === fina ? null : { png, fina };
}

module.exports = { Peles, vestir, trocadaNoJogo, vale, LIMITE };
