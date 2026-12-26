'use strict';
// O pacote em si continua nas maos do atualizador.jar, o mesmo que o Prism chama: uma regra so para todo mundo.
const fsp = require('node:fs/promises'), path = require('node:path');
const { spawn } = require('node:child_process');
const readline = require('node:readline');
const rede = require('./rede'), java = require('./java');
const MANIFESTO = 'https://raw.githubusercontent.com/toinsql/FLOODBORN/main/manifesto.txt';

/** Versao do pacote e do NeoForge que os jogadores devem usar. Sem internet, vale a ultima vista. */
async function olhar(lugar) {
    const guardado = path.join(lugar.raiz, 'pacote.json');
    try {
        const outro = (await fsp.readFile(path.join(lugar.jogo, 'floodborn/manifesto_url.txt'), 'utf8').catch(() => '')).trim();
        const linhas = (await rede.texto(outro || MANIFESTO)).split(/\r?\n/);
        const [nome, formato, versao] = linhas[0].split('\t');
        const neoforge = linhas.find(l => l.startsWith('#neoforge\t'))?.split('\t')[1]?.trim();
        if (nome !== 'floodborn' || formato !== '1' || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(neoforge || '')) throw new Error('O manifesto do pacote veio estranho.');
        const mods = linhas.filter(l => l.split('\t')[3]?.startsWith('mods/')).length;
        const visto = { versao, neoforge, mods };
        await rede.escrever(guardado, JSON.stringify(visto));
        return visto;
    } catch (e) {
        const velho = await rede.lerJson(guardado);
        if (velho) return { ...velho, desligado: true };
        throw e;
    }
}

const instalada = lugar => fsp.readFile(path.join(lugar.jogo, 'floodborn/versao.txt'), 'utf8').then(s => s.trim(), () => '');

function rodar(lugar, pastaJava, extra, linha) {
    return new Promise((ok, erro) => {
        const p = spawn(java.programa(pastaJava), ['-Xmx256m', '-Djava.awt.headless=true', '-Dfloodborn.quieto=true', '-jar', path.join(lugar.jogo, 'floodborn/atualizador.jar'), lugar.jogo, ...extra], { env: java.ambiente(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        let ruim = '';
        readline.createInterface({ input: p.stdout }).on('line', linha);
        p.stderr.on('data', b => { ruim = (ruim + b).slice(-2000); });
        p.on('error', erro);
        p.on('close', codigo => ok({ codigo, ruim }));
    });
}

/** Primeiro baixa contando (--baixar), depois aplica. O segundo passo confere tudo outra vez e nao baixa de novo o que ja chegou. */
async function atualizar(lugar, pastaJava, semente, diga, avanco) {
    const ferramenta = path.join(lugar.jogo, 'floodborn/atualizador.jar');
    if (!await rede.existe(ferramenta)) await rede.escrever(ferramenta, await fsp.readFile(semente));
    const antes = await instalada(lugar);
    let falha = '', nada = false;
    await rodar(lugar, pastaJava, ['--baixar'], l => {
        const c = l.split('\t');
        if (c[0] === 'ANDOU') avanco(+c[1], +c[2]);
        else if (c[0] === 'FALHA') falha = c[1];
        else if (c[0] === 'NADA') nada = true;
    });
    if (falha && !antes) throw new Error('Não deu para baixar o pacote. ' + (falha === 'null' ? 'Confira a internet.' : falha));
    if (!nada && !falha) diga('Guardando no porão');
    const fim = await rodar(lugar, pastaJava, [], () => {});
    if (fim.codigo !== 0) throw new Error('Não deu para instalar o pacote. ' + fim.ruim.replace(/^Atualizador: /gm, '').trim());
    if (!await instalada(lugar)) throw new Error('O pacote não terminou de instalar. Tente de novo.');
    return { mudou: antes !== await instalada(lugar), aviso: falha };
}

module.exports = { olhar, instalada, atualizar };
