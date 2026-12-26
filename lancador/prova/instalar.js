'use strict';
// Instala o pacote inteiro numa pasta e mostra (ou abre) o jogo. Uso: node prova/instalar.js PASTA [--abrir NOME]
const path = require('node:path');
const { nossa } = require('../nucleo/lugares'), jogo = require('../nucleo/jogo'), pacote = require('../nucleo/pacote'), contas = require('../nucleo/contas');
(async () => {
    const lugar = nossa(process.argv[2]), t = Date.now();
    let ultimo = '';
    const passo = (s, a, b) => { const l = b ? `${s} ${Math.floor(10 * a / b) * 10}%` : s; if (l !== ultimo) console.log(((Date.now() - t) / 1000).toFixed(0) + 's', ultimo = l); };
    const visto = await pacote.olhar(lugar); console.log(visto);
    const p = await jogo.preparar(lugar, visto.neoforge, passo);
    console.log(await pacote.atualizar(lugar, p.java, path.join(__dirname, '../../atualizador.jar'), passo, (a, b) => passo('Pacote', a, b)));
    if (process.argv[3] !== '--abrir') return;
    const nome = process.argv[4] || 'Marujo';
    const filho = await jogo.abrir(lugar, p, { nome, uuid: contas.uuidDe(nome) });
    console.log('processo', filho.pid);
    filho.on('exit', c => console.log('saiu com', c));
})().catch(e => { console.error(e); process.exit(1); });
