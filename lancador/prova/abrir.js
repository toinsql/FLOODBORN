'use strict';
// Abre o programa montado, numa pasta vazia, e confere se a tela aparece e responde. Escreve saida/tela.png.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawn } = require('node:child_process');
const saida = path.join(__dirname, '../saida'), win = process.platform === 'win32', pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'fb-'));
const programa = path.join(saida, win ? 'win-unpacked/FLOODBORN.exe' : 'linux-unpacked/floodborn-lancador'), porta = 9333;
(async () => {
    const p = spawn(programa, [`--remote-debugging-port=${porta}`, '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], { env: { ...process.env, FLOODBORN_PASTA: pasta }, stdio: 'inherit' });
    let alvo; for (let k = 0; k < 60 && !alvo; k++) { await new Promise(r => setTimeout(r, 1000)); alvo = await fetch(`http://127.0.0.1:${porta}/json`).then(r => r.json()).then(l => l.find(t => t.url.startsWith('floodborn://tela/')), () => null); }
    if (!alvo) throw new Error('A janela nao abriu.');
    const s = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((ok, erro) => { s.onopen = ok; s.onerror = erro; });
    let n = 0; const espera = new Map(); s.onmessage = m => { const j = JSON.parse(m.data); espera.get(j.id)?.(j.result); };
    const pede = (method, params) => new Promise(ok => { espera.set(++n, ok); s.send(JSON.stringify({ id: n, method, params })); });
    const olha = async js => (await pede('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true })).result.value;
    let texto = ''; for (let k = 0; k < 30 && !/Bem-vindo a bordo/.test(texto); k++) { await new Promise(r => setTimeout(r, 500)); texto = await olha('document.body.innerText'); }
    if (!/Bem-vindo a bordo/.test(texto)) throw new Error('A tela de entrada nao apareceu: ' + texto);
    if (await olha("document.querySelector('#mar').classList.contains('parado')")) throw new Error('O fundo animado nao montou.');
    // A placa de video larga o desenho e volta: no meio fica a foto do mar, nunca uma tela branca.
    const caiu = await olha(`(async () => { const m = document.querySelector('#mar'), x = m.getContext('webgl2').getExtension('WEBGL_lose_context'), W = t => new Promise(r => setTimeout(r, t)); x.loseContext(); await W(500);
        const a = getComputedStyle(m).visibility === 'hidden' && getComputedStyle(document.querySelector('#meio')).backgroundImage.includes('mar-'); x.restoreContext(); await W(2500); return [a, getComputedStyle(m).visibility === 'visible' && !m.getContext('webgl2').isContextLost()]; })()`);
    if (!caiu[0] || !caiu[1]) throw new Error('O fundo nao aguentou a queda da placa de video: ' + caiu);
    const criou = await olha(`(async () => {
        document.querySelector('.embarque .cartao').click();
        const form = document.querySelector('dialog form');
        form.querySelector('input').value = 'Marujo';
        [...form.querySelectorAll('.peca')].find(b => b.textContent === 'Corsária').click();
        form.requestSubmit();
        for (let k = 0; k < 50; k++) {
            await new Promise(r => setTimeout(r, 100));
            if (document.body.dataset.pagina === 'jogar' && document.querySelector('#lado .conta b')?.textContent === 'Marujo') return true;
        }
        return false;
    })()`);
    if (!criou) throw new Error('Nao criou o primeiro pirata offline.');
    const config = path.join(pasta, 'jogo/config/tpirateswg');
    if (!fs.readFileSync(path.join(config, 'pele.png')).equals(fs.readFileSync(path.join(__dirname, '../tela/arte/peles/corsaria-fina.png'))) ||
        !fs.existsSync(path.join(config, 'pele_fina.txt'))) throw new Error('Nao vestiu a Corsaria.');
    await new Promise(r => setTimeout(r, 2500));
    // Sem relatorio de desempenho, o botao explica; ele nunca fica mudo.
    const semRelatorio = await olha(`(async () => { const W = t => new Promise(r => setTimeout(r, t)), acha = (q, t) => [...document.querySelectorAll(q)].find(b => (b.ariaLabel || b.textContent) === t);
        acha('button', 'Ajustes').click(); await W(300); acha('.ajuste button', 'Baixar arquivo').click(); await W(700); const a = document.querySelector('.aviso')?.textContent || ''; document.querySelector('#lado .item').click(); return a; })()`);
    if (!/Ainda não há relatório/.test(semRelatorio)) throw new Error('O botao de desempenho nao respondeu: ' + semRelatorio);
    fs.writeFileSync(path.join(saida, 'tela.png'), Buffer.from((await pede('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    if (!fs.existsSync(path.join(path.dirname(programa), 'resources/atualizador.jar'))) throw new Error('Faltou o atualizador.jar.');
    console.log('O launcher montado abre e responde.'); p.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
