'use strict';
const { app, BrowserWindow, ipcMain, net, protocol, safeStorage, shell, nativeImage, dialog, Menu } = require('electron');
const path = require('node:path'), fsp = require('node:fs/promises'), os = require('node:os');
const { pathToFileURL } = require('node:url');
const rede = require('./nucleo/rede'), { nossa, prism } = require('./nucleo/lugares'), jogo = require('./nucleo/jogo'), pacote = require('./nucleo/pacote');
const contasM = require('./nucleo/contas'), pelesM = require('./nucleo/peles'), mudanca = require('./nucleo/mudanca'), desempenho = require('./nucleo/desempenho');

// Os dados do proprio Electron ficam junto do resto, numa pasta so.
const lugar = nossa();
app.setPath('userData', path.join(lugar.raiz, 'lancador'));
protocol.registerSchemesAsPrivileged([{ scheme: 'floodborn', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit(); else comecar();

function comecar() {
const TELA = path.join(__dirname, 'tela'), CLIENTE = process.env.FLOODBORN_CLIENTE_MICROSOFT || require('./ajustes.json').clienteMicrosoft;
const RAW = 'https://raw.githubusercontent.com/toinsql/FLOODBORN/main/lancador/';
const cofre = {
    // Sem cofre no sistema (alguns Linux) a ficha nao vai para o disco: a pessoa entra de novo na proxima vez.
    trancar: t => safeStorage.isEncryptionAvailable() && !(process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') ? safeStorage.encryptString(t).toString('base64') : '',
    abrir: t => safeStorage.decryptString(Buffer.from(t, 'base64')),
};
const contas = new contasM.Contas(lugar, cofre), peles = new pelesM.Peles(lugar, path.join(TELA, 'arte/peles'));
const total = Math.floor(os.totalmem() / 1048576);
const e = { versao: app.getVersion(), cliente: !!CLIENTE, pacote: null, instalada: '', achadas: [], instancias: [], andamento: null, jogo: 'parado', erro: null, novidades: [], atualizacao: false, entrando: false, ajustes: { memoria: 0, fundo: 'hora', musica: false, sumir: true } };
let janela, login, achadas = [], filho;

// ---- O que a tela ve: nunca as fichas das contas ------------------------------------------------------------------------
const imagem = p => p && 'data:image/png;base64,' + p.png.toString('base64');
const peleDa = c => c && (peles.get(c.veste) || (c.minha ? { id: 'conta', nome: 'Skin da conta', fina: c.minha.fina, png: Buffer.from(c.minha.png, 'base64') } : null));
function visao() {
    const olha = c => { const p = peleDa(c); return { id: c.id, tipo: c.tipo, nome: c.nome, uuid: c.uuid, veste: p?.id || '', pele: imagem(p), fina: !!p?.fina, daConta: c.minha ? { pele: 'data:image/png;base64,' + c.minha.png, fina: c.minha.fina } : null }; };
    return { ...e, achadas: achadas.map(({ tipo, nome, uuid }) => ({ tipo, nome, uuid })), contas: contas.lista.map(olha), atual: contas.atual, peles: peles.lista.map(p => ({ id: p.id, nome: p.nome, fina: p.fina, pronta: !!p.pronta, pele: imagem(p) })), memoria: { total, sozinha: jogo.memoriaPara(total) } };
}
let marcado;
const mandar = () => { if (marcado) return; marcado = setTimeout(() => { marcado = null; if (janela && !janela.isDestroyed()) janela.webContents.send('estado', visao()); }, 40); };
const muda = x => { Object.assign(e, x); mandar(); };

// ---- Skins -------------------------------------------------------------------------------------------------------------
async function buscarPele(url) {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:' || u.host !== 'textures.minecraft.net') throw new Error('Skin de endereço estranho.');
    u.protocol = 'https:';
    const r = await rede.pedir(u.href);
    if (!r.ok) throw new Error('A skin não veio.');
    let b = Buffer.from(await r.arrayBuffer());
    if (b.length > pelesM.LIMITE) b = nativeImage.createFromBuffer(b).toPNG();
    if (!pelesM.vale(b)) throw new Error('A skin veio num formato que o jogo não aceita.');
    return b;
}
/** Guarda a skin da propria conta. Sem ela a pessoa ainda joga, com uma das do launcher. */
async function comPele(c) {
    if (!c.pele?.url || c.minha?.url === c.pele.url && c.minha.fina === c.pele.fina) return c;
    try { return { ...c, minha: { url: c.pele.url, fina: c.pele.fina, png: (await buscarPele(c.pele.url)).toString('base64') } }; } catch { return c; }
}
/** Trocou de skin dentro do jogo? Ela entra no guarda-roupa e fica valendo. */
async function sincronizar() {
    const nova = await pelesM.trocadaNoJogo(lugar).catch(() => null), c = contas.get();
    if (!nova || !c) return;
    if (peleDa(c)?.id !== 'conta' || !c.minha || !Buffer.from(c.minha.png, 'base64').equals(nova.png)) c.veste = (await peles.guardar(nova.png, 'Do jogo', nova.fina)).id;
    await contas.gravar(); await pelesM.vestir(lugar, nova);
}
async function vestirAtual() { if (e.jogo === 'parado') { await fsp.mkdir(lugar.jogo, { recursive: true }); await pelesM.vestir(lugar, peleDa(contas.get())); } }

// ---- Jogar ---------------------------------------------------------------------------------------------------------------
let relogio = { t: 0, n: 0, v: 0 };
function passo(texto, feito, total) {
    const agora = Date.now();
    if (e.andamento?.texto !== texto) relogio = { t: agora, n: feito || 0, v: 0 };
    else if (total && agora - relogio.t > 1000) { const v = (feito - relogio.n) / (agora - relogio.t) * 1000; relogio = { t: agora, n: feito, v: relogio.v ? relogio.v * .7 + v * .3 : v }; }
    muda({ andamento: { texto, feito: feito || 0, total: total || 0, vel: Math.max(0, relogio.v) } });
    if (janela && !janela.isDestroyed()) janela.setProgressBar(total ? Math.min(1, feito / total) : 2);
}

async function jogar() {
    if (e.jogo !== 'parado') return;
    let c = contas.get();
    if (!c) throw new contasM.Recusa('Escolha quem vai jogar.', 'sem_conta');
    muda({ jogo: 'preparando', erro: null });
    try {
        passo('Içando as velas');
        if (c.renova) try { c = await comPele(await contasM.renovar(c)); await contas.trocar(c); } catch (x) { if (!(x instanceof rede.SemRede) && !contasM.semFicha(x)) throw x; }
        const p = await pacote.olhar(lugar); muda({ pacote: p });
        const pronto = await jogo.preparar(lugar, p.neoforge, passo);
        passo('Procurando novidades');
        await pacote.atualizar(lugar, pronto.java, path.join(app.isPackaged ? process.resourcesPath : path.join(__dirname, '..'), 'atualizador.jar'), passo, (a, b) => passo('Carregando o navio', a, b));
        e.instalada = await pacote.instalada(lugar);
        passo('Vestindo a skin'); await pelesM.vestir(lugar, peleDa(c));
        passo('Zarpando');
        const vale = c.token && c.vence > Date.now(), inicio = Date.now();
        filho = await jogo.abrir(lugar, pronto, { nome: c.nome, uuid: c.uuid, xuid: c.xuid, cliente: c.cliente, token: vale ? c.token : '' }, { memoria: e.ajustes.memoria || undefined });
        muda({ jogo: 'jogando', andamento: null });
        filho.once('exit', (codigo, sinal) => fechou(codigo ?? sinal, inicio));
        // A janela so some quando o jogo passou dos primeiros segundos; sem janela o launcher quase nao gasta memoria.
        setTimeout(() => { if (e.jogo === 'jogando' && e.ajustes.sumir && janela && !janela.isDestroyed()) janela.destroy(); }, 9000);
    } catch (x) { muda({ jogo: 'parado', andamento: null }); throw x; }
    finally { if (janela && !janela.isDestroyed()) janela.setProgressBar(-1); }
}

async function fechou(codigo, inicio) {
    filho = null;
    const pronto = path.join(lugar.jogo, 'floodborn/pronto.txt'), s = await rede.existe(pronto);
    if (codigo === 0 && s && s.mtimeMs > inicio) {
        // Saiu novidade com o jogo aberto. Se foi o proprio jogo que fechou para trocar os arquivos, ele volta sozinho: o launcher sai da frente.
        muda({ jogo: 'reiniciando' });
        for (let k = 0; k < 30; k++) { await rede.espera(500); if (!await rede.existe(pronto)) { muda({ jogo: 'parado' }); if (e.ajustes.sumir) app.quit(); return; } }
    }
    let erro = null;
    if (codigo !== 0) erro = { texto: 'O jogo fechou sozinho.', detalhe: await motivo(inicio), registro: true };
    muda({ jogo: 'parado', erro });
    await sincronizar().catch(() => {}); mandar();
    if (!janela || janela.isDestroyed()) abrirJanela(); else janela.show();
}

/** O comeco do ultimo relato de queda, ou o fim do registro. */
async function motivo(inicio) {
    const d = path.join(lugar.jogo, 'crash-reports'); let novo;
    for (const n of await fsp.readdir(d).catch(() => [])) { const s = await rede.existe(path.join(d, n)); if (s && s.mtimeMs > inicio && (!novo || s.mtimeMs > novo.t)) novo = { n, t: s.mtimeMs }; }
    // Sem os codigos de cor do console.
    const limpo = async f => (await fsp.readFile(f, 'utf8').catch(() => '')).replace(/\x1b\[[\d;]*m/g, '').replace(/[^\P{Cc}\n\t]/gu, '');
    if (novo) { const l = (await limpo(path.join(d, novo.n))).split('\n'), i = l.findIndex(x => x.startsWith('Description:')); return l.slice(Math.max(0, i), i + 4).join('\n').trim().slice(0, 600); }
    return (await limpo(path.join(lugar.raiz, 'jogo.log'))).trim().split('\n').slice(-6).join('\n').slice(-600);
}

// ---- Pedidos da tela ---------------------------------------------------------------------------------------------------
async function procurarContas(pastas) {
    const tem = new Set(contas.lista.map(c => c.uuid));
    const vistas = new Map();
    for (const c of [...await contasM.doPrism(pastas), ...pastas ? [] : await contasM.doOficial()]) if (!tem.has(c.uuid) && !vistas.has(c.uuid)) vistas.set(c.uuid, c);
    achadas = [...vistas.values()]; mandar();
    return achadas.length;
}
async function entrou(c) {
    const primeira = !contas.lista.length;
    await contas.entrar(await comPele(c));
    achadas = achadas.filter(a => a.uuid !== c.uuid);
    if (primeira) await sincronizar(); await vestirAtual(); mandar();
}
const pedidos = {
    estado: async () => visao(),
    async microsoft() {
        login?.abort(); const meu = login = new AbortController(); muda({ entrando: true });
        try { const c = await contasM.microsoft(CLIENTE, u => shell.openExternal(u), { sinal: meu.signal }); await entrou(c); janela?.show(); janela?.focus(); }
        finally { if (login === meu) { login = null; muda({ entrando: false }); } }
    },
    cancelarLogin: async () => login?.abort(),
    async usarAchada(uuid) { const c = achadas.find(a => a.uuid === uuid); if (!c) return; muda({ entrando: true }); try { await entrou(await contasM.confirmar(c)); } finally { muda({ entrando: false }); } },
    async procurarPrism() {
        const r = await dialog.showOpenDialog(janela, { title: 'Pasta do Prism Launcher', properties: ['openDirectory'] });
        if (r.canceled) return;
        const d = r.filePaths[0], onde = [d, path.join(d, 'PrismLauncher'), path.join(d, 'UserData')];
        muda({ instancias: await mudanca.procurar([...prism(), ...onde]) });
        if (!await procurarContas(onde) && !e.instancias.length) throw new Error('Não achei nenhuma conta do Minecraft nessa pasta.');
    },
    async offline(nome, veste) { await contas.offline(typeof nome === 'string' ? nome.trim() : '', peles.get(veste)?.id); await vestirAtual(); mandar(); },
    async escolher(id) { await contas.escolher(id); await vestirAtual(); mandar(); },
    async sair(id) { await contas.sair(id); await procurarContas(); await vestirAtual(); mandar(); },
    async vestir(id) { const c = contas.get(); if (!c || id !== 'conta' && !peles.get(id)) return; c.veste = id; await contas.gravar(); await vestirAtual(); mandar(); },
    async guardarPele(b64, nome, fina) { const p = await peles.guardar(Buffer.from(String(b64), 'base64'), nome, fina); await pedidos.vestir(p.id); mandar(); return p.id; },
    async bracoFino(id, fina) { const p = peles.get(id); if (!p || p.pronta) return; p.fina = !!fina; await peles.gravar(); await vestirAtual(); mandar(); },
    async apagarPele(id) { await peles.apagar(id); for (const c of contas.lista) if (c.veste === id) c.veste = c.minha ? 'conta' : 'capitao'; await contas.gravar(); await vestirAtual(); mandar(); },
    async peleDoJogador(nome) { const p = await contasM.peleDe(String(nome).trim()), png = await buscarPele(p.pele.url); return pedidos.guardarPele(png.toString('base64'), p.nome, p.pele.fina); },
    async trazer(pasta) {
        const i = e.instancias.find(x => x.pasta === pasta); if (!i || e.jogo !== 'parado') return;
        muda({ jogo: 'preparando', erro: null });
        try { await mudanca.trazer(i.pasta, lugar, (a, b) => passo('Trazendo tudo do Prism', a, b)); e.instalada = await pacote.instalada(lugar); await sincronizar(); }
        finally { muda({ jogo: 'parado', andamento: null }); janela?.setProgressBar(-1); }
    },
    jogar,
    async ajustar(novo) {
        const a = e.ajustes;
        if ('memoria' in novo) a.memoria = novo.memoria ? Math.max(2500, Math.min(total - 1500, Math.round(novo.memoria))) : 0;
        if (['hora', 'tarde', 'noite', 'cenas'].includes(novo.fundo)) a.fundo = novo.fundo;
        for (const k of ['musica', 'sumir']) if (k in novo) a[k] = !!novo[k];
        await rede.escrever(path.join(lugar.raiz, 'ajustes.json'), JSON.stringify(a)); mandar();
    },
    async abrirPasta(qual) { const d = { jogo: lugar.jogo, mundos: path.join(lugar.jogo, 'saves'), fotos: path.join(lugar.jogo, 'screenshots'), mods: path.join(lugar.jogo, 'mods') }[qual]; if (d) { await fsp.mkdir(d, { recursive: true }); await shell.openPath(d); } },
    abrirRegistro: async () => { await shell.openPath(path.join(lugar.raiz, 'jogo.log')); },
    async baixarDesempenho() { const f = await desempenho.baixar(lugar, app.getPath('downloads')); shell.showItemInFolder(f); return path.basename(f); },
    limparErro: async () => muda({ erro: null }),
    site: async qual => { const u = { github: 'https://github.com/toinsql/FLOODBORN', creditos: 'https://github.com/toinsql/FLOODBORN/blob/main/CREDITOS.md', comprar: 'https://www.minecraft.net/store/minecraft-java-bedrock-edition-pc' }[qual]; if (u) await shell.openExternal(u); },
    reiniciar: async () => { if (e.atualizacao && e.jogo === 'parado') require('electron-updater').autoUpdater.quitAndInstall(true, true); },
};
const daTela = q => q.senderFrame?.url.startsWith('floodborn://tela/');
ipcMain.handle('pedir', async (q, nome, ...a) => {
    if (!daTela(q) || !Object.hasOwn(pedidos, nome)) return { erro: 'Pedido desconhecido.' };
    try { return { certo: await pedidos[nome](...a) }; }
    catch (x) { if (!(x instanceof contasM.Recusa) && !(x instanceof rede.SemRede)) console.error(nome, x); return { erro: x.message || String(x), tipo: x.tipo || (x instanceof rede.SemRede ? 'rede' : '') }; }
});

// ---- Janela ------------------------------------------------------------------------------------------------------------
function abrirJanela() {
    janela = new BrowserWindow({
        width: 1220, height: 740, minWidth: 980, minHeight: 620, show: false, backgroundColor: '#1e1e1e', title: 'FLOODBORN', icon: path.join(TELA, process.platform === 'win32' ? 'arte/icone.ico' : 'arte/icone.png'),
        titleBarStyle: 'hidden', titleBarOverlay: process.platform === 'darwin' ? true : { color: '#00000000', symbolColor: '#ffffff', height: 34 },
        webPreferences: { preload: path.join(__dirname, 'ponte.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
    });
    janela.once('ready-to-show', () => janela.show());
    janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    janela.webContents.on('will-navigate', v => v.preventDefault());
    janela.loadURL('floodborn://tela/index.html');
}
app.on('second-instance', () => { if (!janela || janela.isDestroyed()) { if (e.jogo !== 'jogando') abrirJanela(); } else { if (janela.isMinimized()) janela.restore(); janela.show(); janela.focus(); } });
app.on('window-all-closed', () => { if (e.jogo === 'jogando' && e.ajustes.sumir || e.jogo === 'reiniciando') return; app.quit(); });

const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8' };
async function servir(q) {
    const u = new URL(q.url), rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    if (u.host === 'musica') {
        // A musica vem do pacote que a pessoa ja baixou; antes disso, silencio.
        const mod = (await fsp.readdir(path.join(lugar.jogo, 'mods')).catch(() => [])).find(n => /^tpirateswg-.*\.jar$/.test(n));
        const b = mod && await require('./nucleo/zip').ler(path.join(lugar.jogo, 'mods', mod), 'assets/tpirateswg/sounds/musica/first_light.ogg').catch(() => null);
        return b ? new Response(b, { headers: { 'Content-Type': 'audio/ogg', 'Access-Control-Allow-Origin': '*' } }) : new Response(null, { status: 404 });
    }
    const p = path.resolve(TELA, rel);
    if (u.host !== 'tela' || !p.startsWith(TELA + path.sep)) return new Response(null, { status: 404 });
    const r = await net.fetch(pathToFileURL(p).href, { headers: q.headers });
    const tipo = TIPOS[p.split('.').pop()]; if (!tipo) return r;
    const h = new Headers(r.headers); h.set('Content-Type', tipo);
    if (p.endsWith('.html')) h.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: floodborn://musica; connect-src 'self' floodborn://musica; font-src 'self'");
    return new Response(r.body, { status: r.status, headers: h });
}

app.whenReady().then(async () => {
    // A rede do Node abre quantas conexoes precisar; a do Chromium para em seis por site, e sao milhares de arquivos pequenos. A do Chromium fica de
    // reserva: ela conhece o proxy do sistema e o certificado de antivirus que olha a internet.
    let reserva = false;
    const doSistema = (u, o) => net.fetch(u, { ...o, bypassCustomProtocolHandlers: true, credentials: 'omit' });
    rede.usar(async (u, o = {}) => {
        if (reserva) return doSistema(u, o);
        try { return await fetch(u, o); } catch (x) { if (o.signal?.aborted) throw x; const r = await doSistema(u, o); reserva = true; return r; }
    });
    protocol.handle('floodborn', servir);
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    const guardados = await rede.lerJson(path.join(lugar.raiz, 'ajustes.json'), {});
    for (const k of Object.keys(e.ajustes)) if (typeof guardados[k] === typeof e.ajustes[k]) e.ajustes[k] = guardados[k];
    await contas.ler(); await peles.ler(); await sincronizar().catch(x => console.error('skin', x));
    e.instalada = await pacote.instalada(lugar);
    e.novidades = await rede.lerJson(path.join(__dirname, 'novidades.json'), []);
    abrirJanela();
    procurarContas().catch(x => console.error('contas', x));
    if (!e.instalada) mudanca.procurar().then(i => muda({ instancias: i }), x => console.error('prism', x));
    pacote.olhar(lugar).then(p => muda({ pacote: p }), () => {});
    rede.json(RAW + 'novidades.json').then(n => { if (Array.isArray(n)) muda({ novidades: n }); }, () => {});
    if (app.isPackaged) {
        const { autoUpdater } = require('electron-updater');
        autoUpdater.on('update-downloaded', () => muda({ atualizacao: true })); autoUpdater.on('error', x => console.error('launcher:', x.message));
        autoUpdater.checkForUpdates().catch(() => {});
    }
});
}
