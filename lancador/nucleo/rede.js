'use strict';
// Baixar e conferir. Tudo que entra no disco passa por um arquivo .parte e so troca de nome depois da assinatura bater.
const fs = require('node:fs'), fsp = fs.promises, path = require('node:path'), crypto = require('node:crypto');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const AGENTE = 'floodborn-lancador';
let buscar = (...a) => fetch(...a);
/** O programa usa a rede do Electron (respeita o proxy do sistema); as provas usam a do Node ou uma de mentira. */
const usar = f => { buscar = f; };

class SemRede extends Error {}
const espera = ms => new Promise(r => setTimeout(r, ms));

async function pedir(url, opcoes = {}, prazo = 20000) {
    const corte = new AbortController(), relogio = setTimeout(() => corte.abort(), prazo);
    try { return await buscar(url, { ...opcoes, headers: { 'User-Agent': AGENTE, ...opcoes.headers }, signal: corte.signal }); }
    catch (e) { throw new SemRede(`Sem conexão com ${new URL(url).host}.`, { cause: e }); }
    finally { clearTimeout(relogio); }
}

async function json(url, opcoes, prazo) {
    const r = await pedir(url, opcoes, prazo);
    if (!r.ok) throw new Error(`${new URL(url).host} respondeu ${r.status}.`);
    return r.json();
}

/** O GitHub as vezes responde 503 por um instante: insiste antes de desistir. */
async function texto(url) {
    for (let vez = 1; ; vez++) {
        const r = await pedir(url);
        if (r.ok) return r.text();
        if (vez === 4 || r.status < 500 && r.status !== 429) throw new Error(`${new URL(url).host} respondeu ${r.status}.`);
        await espera(400 << vez);
    }
}

async function assinatura(arquivo, tipo = 'sha1') {
    const h = crypto.createHash(tipo);
    await pipeline(fs.createReadStream(arquivo), h);
    return h.digest('hex');
}

const existe = p => fsp.stat(p).catch(() => null);

/** Ja esta no lugar? O tamanho basta no dia a dia; a assinatura foi conferida quando o arquivo chegou. */
async function pronto(item) {
    const s = await existe(item.para);
    return !!s && s.isFile() && (item.tamanho == null || s.size === item.tamanho);
}

/** Baixa um arquivo { url, para, sha1?, tamanho? }. `andou` recebe os bytes que chegaram (negativo quando uma tentativa se perde). */
async function um(item, andou = () => {}) {
    await fsp.mkdir(path.dirname(item.para), { recursive: true });
    const parte = `${item.para}.${process.pid}.parte`;
    let erro;
    for (let vez = 0; vez < 4; vez++) {
        if (vez) await espera(400 << vez);
        let meu = 0;
        // Prazo por silencio, nao por duracao: internet lenta pode levar o tempo que precisar.
        const corte = new AbortController();
        let relogio = setTimeout(() => corte.abort(), 30000);
        try {
            const r = await buscar(item.url, { headers: { 'User-Agent': AGENTE }, signal: corte.signal });
            if (!r.ok) { const e = new Error(`${path.basename(item.para)}: o servidor respondeu ${r.status}.`); e.fatal = r.status === 404; throw e; }
            const h = crypto.createHash('sha1');
            const conta = new Transform({ transform(b, _, ok) { clearTimeout(relogio); relogio = setTimeout(() => corte.abort(), 30000); meu += b.length; h.update(b); andou(b.length); ok(null, b); } });
            await pipeline(Readable.fromWeb(r.body), conta, fs.createWriteStream(parte));
            if (item.sha1 && h.digest('hex') !== item.sha1) throw new Error(`${path.basename(item.para)} chegou com defeito.`);
            await trocar(parte, item.para);
            return;
        } catch (e) {
            erro = e; andou(-meu);
            await fsp.rm(parte, { force: true }).catch(() => {});
            if (e.fatal) break;
        } finally { clearTimeout(relogio); }
    }
    throw erro.fatal || /defeito/.test(erro.message) ? erro : new SemRede(`Não deu para baixar ${path.basename(item.para)}.`, { cause: erro });
}

/** O antivirus segura arquivo recem-criado por um instante. */
async function trocar(de, para) {
    for (let k = 0; ; k++) {
        try { return await fsp.rename(de, para); } catch (e) { if (k >= 6 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; await espera(150 << k); }
    }
}

async function escrever(arquivo, dados) {
    await fsp.mkdir(path.dirname(arquivo), { recursive: true });
    const t = `${arquivo}.${process.pid}.tmp`;
    await fsp.writeFile(t, dados);
    await trocar(t, arquivo);
}

/**
 * Baixa o que faltar de uma lista, varios ao mesmo tempo. `perto(item)` pode apontar uma copia que ja existe no computador (Prism, lancador oficial):
 * ela e conferida antes de valer.
 */
async function lista(itens, { juntos = 12, avanco = () => {}, perto } = {}) {
    const vistos = new Set(), falta = [];
    for (const i of itens) { if (vistos.has(i.para)) continue; vistos.add(i.para); if (!await pronto(i)) falta.push(i); }
    const total = falta.reduce((s, i) => s + (i.tamanho || 0), 0);
    let feito = 0, proximo = 0, caiu;
    const andou = n => { feito += n; avanco(feito, total); };
    if (falta.length) avanco(0, total);
    await Promise.all(Array.from({ length: Math.min(juntos, falta.length) }, async () => {
        while (!caiu && proximo < falta.length) {
            const i = falta[proximo++];
            try {
                const local = perto && i.sha1 && await perto(i);
                if (local && await assinatura(local).catch(() => '') === i.sha1) {
                    await fsp.mkdir(path.dirname(i.para), { recursive: true });
                    await fsp.copyFile(local, i.para); andou(i.tamanho || 0);
                } else await um(i, andou);
            } catch (e) { caiu ??= e; }
        }
    }));
    if (caiu) throw caiu;
    return falta.length;
}

const lerJson = async (p, senao = null) => { try { return JSON.parse(await fsp.readFile(p, 'utf8')); } catch { return senao; } };

module.exports = { usar, pedir, json, texto, um, lista, assinatura, existe, escrever, lerJson, espera, trocar, SemRede };
