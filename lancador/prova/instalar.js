'use strict';
// Instala o pacote inteiro numa pasta e mostra (ou abre) o jogo. Uso: node prova/instalar.js PASTA [--abrir NOME [--conferir]]
// --conferir: espera o NeoForge achar os mods e fecha. Serve em maquina sem video, onde a janela do jogo nao abre.
const path = require('node:path'), fs = require('node:fs/promises');
const { nossa } = require('../nucleo/lugares'), jogo = require('../nucleo/jogo'), pacote = require('../nucleo/pacote'), contas = require('../nucleo/contas');
(async () => {
    const lugar = nossa(process.argv[2]), t = Date.now();
    let ultimo = '';
    const passo = (s, a, b) => { const l = b ? `${s} ${Math.floor(10 * a / b) * 10}%` : s; if (l !== ultimo) console.log(((Date.now() - t) / 1000).toFixed(0) + 's', ultimo = l); };
    const visto = await pacote.olhar(lugar); console.log(visto);
    const p = await jogo.preparar(lugar, visto.neoforge, passo);
    console.log(await pacote.atualizar(lugar, p.java, path.join(__dirname, '../../atualizador.jar'), passo, (a, b) => passo('Pacote', a, b)));
    if (process.argv[3] !== '--abrir') return;
    const nome = process.argv[4] || 'Marujo', fml = path.join(lugar.jogo, 'config/fml.toml');
    // A janela de carregamento do NeoForge abre antes de procurar os mods, e sem placa de video ela para tudo.
    if (process.argv[5] === '--conferir') await fs.writeFile(fml, (await fs.readFile(fml, 'utf8')).replace(/^earlyWindowControl\s*=.*$/m, 'earlyWindowControl = false'));
    const filho = await jogo.abrir(lugar, p, { nome, uuid: contas.uuidDe(nome) });
    console.log('processo', filho.pid);
    filho.on('exit', c => console.log('saiu com', c));
    if (process.argv[5] !== '--conferir') return;
    for (let k = 0; k < 90; k++) {
        await new Promise(r => setTimeout(r, 1000));
        const diario = await fs.readFile(path.join(lugar.raiz, 'jogo.log'), 'utf8').catch(() => '');
        if (/Found mod file "tpirateswg-/.test(diario) && /ModLauncher running/.test(diario)) { console.log('O jogo abriu e achou os mods.'); filho.kill(); process.exit(0); }
        if (filho.exitCode !== null) break;
    }
    console.error((await fs.readFile(path.join(lugar.raiz, 'jogo.log'), 'utf8').catch(() => '')).slice(-3000)); throw new Error('O jogo nao chegou a achar os mods.');
})().catch(e => { console.error(e); process.exit(1); });
