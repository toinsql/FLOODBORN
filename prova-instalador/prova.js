'use strict';
// Temporario: instala como uma pessoa, abre, deixa o launcher se atualizar e desinstala. Fotos em fotos/.
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const F = path.resolve('fotos'), W = ms => new Promise(r => setTimeout(r, ms)), L = (...a) => console.log(...a);
fs.mkdirSync(F, { recursive: true });
const ps = c => execFileSync('powershell', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim();
const mesa = n => { try { ps(`Add-Type -A System.Windows.Forms,System.Drawing; $b=[Windows.Forms.SystemInformation]::VirtualScreen; $i=New-Object Drawing.Bitmap $b.Width,$b.Height; $g=[Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${path.join(F, n + '.png')}')`); } catch (e) { L('sem foto da mesa', n, String(e.message).slice(0, 200)); } };
const registro = () => { const s = ps(`Get-ItemProperty HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* -ErrorAction SilentlyContinue | ? DisplayName -like 'FLOODBORN*' | Select DisplayName,DisplayVersion,InstallLocation,QuietUninstallString,UninstallString,PSPath | ConvertTo-Json`); return s ? JSON.parse(s) : null; };
const rodando = () => ps(`@(Get-Process FLOODBORN -ErrorAction SilentlyContinue).Count`);
const mata = () => { try { execFileSync('taskkill', ['/F', '/T', '/IM', 'FLOODBORN.exe'], { stdio: 'ignore' }); } catch {} };
const falhas = [], exige = (ok, t) => { L(ok ? 'OK    ' : 'FALHOU', t); if (!ok) falhas.push(t); };
async function abre(exe, extra = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']) {
    spawn(exe, ['--remote-debugging-port=9333', ...extra], { detached: true, stdio: 'ignore' }).unref();
    let alvo; for (let k = 0; k < 60 && !alvo; k++) { await W(1000); alvo = await fetch('http://127.0.0.1:9333/json').then(r => r.json()).then(l => l.find(t => t.url.startsWith('floodborn://tela/')), () => null); }
    if (!alvo) return null;
    const s = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((a, b) => { s.onopen = a; s.onerror = b; });
    let n = 0; const esp = new Map(); s.onmessage = m => { const j = JSON.parse(m.data); esp.get(j.id)?.(j.result); };
    const pede = (method, params) => new Promise(ok => { esp.set(++n, ok); s.send(JSON.stringify({ id: n, method, params })); });
    return { olha: async js => (await pede('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }))?.result?.value, foto: async nome => fs.writeFileSync(path.join(F, nome + '.png'), Buffer.from((await pede('Page.captureScreenshot', { format: 'png' })).data, 'base64')) };
}
(async () => {
    mesa('0-antes');
    // Como um clique duplo: sem /S, com a janela do instalador.
    const inst = path.resolve(process.argv[2]), p = spawn(inst, [], { stdio: 'ignore' }); let saiu = null; p.on('exit', c => { saiu = c; });
    await W(1500); mesa('1-instalando'); await W(3000); mesa('1-instalando-b');
    for (let k = 0; k < 90 && saiu === null; k++) await W(1000);
    exige(saiu === 0, 'o instalador terminou (codigo ' + saiu + ')');
    let sozinho = 0; for (let k = 0; k < 20 && !+sozinho; k++) { await W(1000); sozinho = rodando(); }
    exige(+sozinho > 0, 'o launcher abriu sozinho no fim');
    await W(9000); mesa('2-aberto-sozinho');
    const r = registro(); L(JSON.stringify(r)); exige(r?.DisplayVersion === '1.0.1', 'aparece em Aplicativos instalados como ' + r?.DisplayVersion);
    const area = path.join(ps(`[Environment]::GetFolderPath('Desktop')`), 'FLOODBORN.lnk'), menu = path.join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/FLOODBORN.lnk');
    exige(fs.existsSync(area), 'atalho na area de trabalho'); exige(fs.existsSync(menu), 'atalho no menu Iniciar');
    const exe = ps(`(New-Object -ComObject WScript.Shell).CreateShortcut('${area}').TargetPath`); L('programa', exe); exige(fs.existsSync(exe), 'o atalho aponta para o programa');
    mata(); await W(3000);
    const versao = () => ps(`(Get-Item '${exe}').VersionInfo.ProductVersion`);
    let t = await abre(exe); exige(!!t, 'abre de novo pelo programa instalado');
    if (t) {
        await W(4000); const txt = await t.olha('document.body.innerText'); exige(/Bem-vindo a bordo/.test(txt), 'tela de entrada'); await t.foto('3-versao-antiga');
        let tem = false; for (let k = 0; k < 150 && !tem; k++) { await W(1000); tem = await t.olha("document.body.innerText.includes('Atualizar o launcher')"); }
        exige(tem, 'achou e baixou a versao nova sozinho');
        if (tem) {
            await t.foto('4-tem-novidade'); L('versao antes', versao());
            t.olha("navio.pedir('reiniciar')").catch(() => {});
            let v = ''; for (let k = 0; k < 90 && !/^1\.0\.2/.test(v); k++) { await W(1000); try { v = versao(); } catch {} }
            exige(/^1\.0\.2/.test(v), 'virou a versao ' + v);
            let vivo = 0; for (let k = 0; k < 40 && !+vivo; k++) { await W(1000); vivo = rodando(); } exige(+vivo > 0, 'voltou sozinho depois de atualizar');
            await W(8000); mesa('5-atualizado'); L(JSON.stringify(registro()));
        }
        mata(); await W(3000); t = await abre(exe); exige(!!t, 'abre depois da atualizacao');
        if (t) { await W(5000); await t.foto('6-versao-nova'); exige(/Launcher 1\.0\.2/.test(await t.olha('document.body.innerText')), 'mostra Launcher 1.0.2'); }
    }
    mata(); await W(3000);
    const des = registro()?.UninstallString?.match(/^"([^"]+)"/)?.[1]; if (des) { execFileSync(des, ['/S', '/currentuser']); for (let k = 0; k < 60 && registro(); k++) await W(1000); await W(4000); }
    exige(!!des && !registro() && !fs.existsSync(exe) && !fs.existsSync(area), 'desinstala por completo');
    L(falhas.length ? 'FALHAS: ' + falhas.join('; ') : 'TUDO CERTO'); process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); mesa('erro'); process.exit(1); });
