'use strict';
// Quem joga. A chave de tudo e o "dono": uma conta que tem o Minecraft, confirmada uma vez. Depois dela, o jogo offline fica liberado com qualquer nome.
const fsp = require('node:fs/promises'), path = require('node:path'), crypto = require('node:crypto'), http = require('node:http');
const rede = require('./rede'), lugares = require('./lugares');

const LOGIN = 'https://login.microsoftonline.com/consumers/oauth2/v2.0', MC = 'https://api.minecraftservices.com';
const ESCOPO = 'XboxLive.signin offline_access';
const agora = () => Date.now();

class Recusa extends Error { constructor(m, tipo) { super(m); this.tipo = tipo; } }

/** O mesmo numero que um servidor sem autenticacao da para o nome. */
function uuidDe(nome) {
    const b = crypto.createHash('md5').update('OfflinePlayer:' + nome, 'utf8').digest();
    b[6] = b[6] & 0x0f | 0x30; b[8] = b[8] & 0x3f | 0x80;
    return traco(b.toString('hex'));
}
const traco = u => u.replace(/-/g, '').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5').toLowerCase();
const nomeVale = n => /^[A-Za-z0-9_]{3,16}$/.test(n);

// ---- Microsoft -> Xbox -> Minecraft ---------------------------------------------------------------------------------

const enviar = (url, corpo, extra = {}) => rede.pedir(url, { method: 'POST', body: corpo instanceof URLSearchParams ? corpo.toString() : JSON.stringify(corpo), headers: { 'Content-Type': corpo instanceof URLSearchParams ? 'application/x-www-form-urlencoded' : 'application/json', Accept: 'application/json', ...extra } });

async function fichas(campos) {
    const r = await enviar(LOGIN + '/token', new URLSearchParams(campos));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Recusa(j.error === 'invalid_grant' ? 'O login venceu. Entre de novo.' : `A Microsoft recusou o login (${j.error || r.status}).`, j.error === 'invalid_grant' ? 'venceu' : 'microsoft');
    return j;
}

/** Com a ficha da Microsoft, pega a do Minecraft, confere se a conta tem o jogo e le o perfil. */
async function entrarNoMinecraft(fichaMs) {
    const xbl = await enviar('https://user.auth.xboxlive.com/user/authenticate', { Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 'd=' + fichaMs }, RelyingParty: 'http://auth.xboxlive.com', TokenType: 'JWT' }, { 'x-xbl-contract-version': '1' });
    if (!xbl.ok) throw new Recusa(`O Xbox Live recusou o login (${xbl.status}).`, 'xbox');
    const a = await xbl.json();
    const xsts = await enviar('https://xsts.auth.xboxlive.com/xsts/authorize', { Properties: { SandboxId: 'RETAIL', UserTokens: [a.Token] }, RelyingParty: 'rp://api.minecraftservices.com/', TokenType: 'JWT' }, { 'x-xbl-contract-version': '1' });
    const b = await xsts.json().catch(() => ({}));
    if (!xsts.ok) throw new Recusa({
        2148916227: 'Esta conta está banida do Xbox.', 2148916233: 'Esta conta ainda não tem perfil no Xbox. Crie um em xbox.com e tente de novo.', 2148916235: 'O Xbox Live não funciona no país desta conta.',
        2148916236: 'A conta precisa confirmar a idade em xbox.com.', 2148916237: 'A conta precisa confirmar a idade em xbox.com.', 2148916238: 'Conta de menor de idade: um adulto precisa colocá-la numa família da Microsoft.',
    }[b.XErr] || `O Xbox Live recusou a conta (${b.XErr || xsts.status}).`, 'xbox');
    const usuario = b.DisplayClaims.xui[0];
    const r = await enviar(MC + '/authentication/login_with_xbox', { identityToken: `XBL3.0 x=${usuario.uhs};${b.Token}` });
    if (r.status === 403) throw new Recusa('A Mojang ainda não liberou o login deste launcher. Enquanto isso, entre com o Prism ou com o launcher do Minecraft.', 'liberacao');
    if (!r.ok) throw new Recusa(`O Minecraft recusou o login (${r.status}).`, 'minecraft');
    const m = await r.json();
    return { token: m.access_token, vence: agora() + m.expires_in * 1000, xuid: usuario.xid || '', ...await perfil(m.access_token) };
}

/** Le o perfil com a ficha do Minecraft. Conta sem o jogo nao tem perfil. */
async function perfil(token) {
    const r = await rede.pedir(MC + '/minecraft/profile', { headers: { Authorization: 'Bearer ' + token } });
    if (r.status === 404) throw new Recusa('Esta conta não tem o Minecraft: Java Edition.', 'sem_jogo');
    if (r.status === 401) throw new Recusa('O login venceu. Entre de novo.', 'venceu');
    if (!r.ok) throw new Error(`O Minecraft respondeu ${r.status}.`);
    const p = await r.json(), pele = p.skins?.find(s => s.state === 'ACTIVE');
    return { nome: p.name, uuid: traco(p.id), pele: pele ? { url: pele.url, fina: pele.variant === 'SLIM' } : null };
}

/**
 * Login normal da Microsoft, no navegador da pessoa (senha e verificacao em duas etapas ficam so entre ela e a Microsoft). A resposta volta por um
 * endereco local que vive so durante o login.
 */
async function microsoft(cliente, abrirSite, { sinal } = {}) {
    if (!cliente) throw new Recusa('O login direto da Microsoft ainda não foi configurado neste launcher. Entre com o Prism ou com o launcher do Minecraft.', 'sem_cliente');
    const segredo = crypto.randomBytes(48).toString('base64url'), estado = crypto.randomBytes(24).toString('base64url');
    const porta = http.createServer();
    await new Promise((ok, erro) => { porta.once('error', erro); porta.listen(0, '127.0.0.1', ok); });
    const volta = `http://localhost:${porta.address().port}`;
    try {
        const codigo = new Promise((ok, erro) => {
            const relogio = setTimeout(() => erro(new Recusa('O login demorou demais. Tente de novo.', 'demorou')), 10 * 60000);
            relogio.unref?.();
            sinal?.addEventListener('abort', () => erro(new Recusa('Login cancelado.', 'cancelado')), { once: true });
            porta.on('request', (q, s) => {
                const u = new URL(q.url, volta);
                if (u.pathname !== '/' || u.searchParams.get('state') !== estado) { s.writeHead(404).end(); return; }
                const deu = u.searchParams.get('code');
                s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' }).end(pagina(!!deu));
                clearTimeout(relogio);
                deu ? ok(deu) : erro(new Recusa('Login cancelado.', 'cancelado'));
            });
        });
        codigo.catch(() => {});
        await abrirSite(`${LOGIN}/authorize?` + new URLSearchParams({ client_id: cliente, response_type: 'code', redirect_uri: volta, scope: ESCOPO, state: estado, prompt: 'select_account', code_challenge_method: 'S256', code_challenge: crypto.createHash('sha256').update(segredo).digest('base64url') }));
        const f = await fichas({ client_id: cliente, grant_type: 'authorization_code', code: await codigo, redirect_uri: volta, code_verifier: segredo, scope: ESCOPO });
        const m = await entrarNoMinecraft(f.access_token);
        return { tipo: 'microsoft', cliente, renova: f.refresh_token, escopo: ESCOPO, ...m };
    } finally { porta.close(); porta.closeAllConnections?.(); }
}

const pagina = deu => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>FLOODBORN</title><style>body{margin:0;height:100vh;display:grid;place-items:center;background:#1e1e1e;color:#fff;font:18px system-ui;text-align:center}h1{color:#ffe3a8}</style><div><h1>${deu ? 'Tudo certo, capitão!' : 'Login cancelado'}</h1><p>Pode fechar esta aba e voltar ao launcher.</p></div></html>`;

/** Conta pronta para abrir o jogo: renova a ficha quando falta menos de dez minutos. */
async function renovar(conta) {
    if (conta.token && conta.vence > agora() + 600000) return conta;
    if (!conta.renova) throw new Recusa('O login venceu. Entre de novo.', 'venceu');
    const f = await fichas({ client_id: conta.cliente, grant_type: 'refresh_token', refresh_token: conta.renova, scope: conta.escopo || ESCOPO });
    return { ...conta, renova: f.refresh_token || conta.renova, ...await entrarNoMinecraft(f.access_token) };
}

// ---- Contas que ja estao neste computador ----------------------------------------------------------------------------

/** Contas do Prism. O arquivo e dele e so e lido. `pasta` pode ser a de um Prism portatil. */
async function doPrism(pastas = lugares.prism()) {
    const achadas = [];
    for (const d of pastas) for (const a of (await rede.lerJson(path.join(d, 'accounts.json')))?.accounts || []) {
        if (a.type !== 'MSA' || !a.profile?.id || !a.profile.name || a.entitlement?.ownsMinecraft === false) continue;
        achadas.push({
            tipo: 'prism', nome: a.profile.name, uuid: traco(a.profile.id), ativa: !!a.active, cliente: a['msa-client-id'] || '', renova: a.msa?.refresh_token || '', escopo: 'XboxLive.SignIn XboxLive.offline_access',
            token: a.ygg?.token || '', vence: (a.ygg?.exp || 0) * 1000, xuid: a['xrp-main']?.extra?.xid || '', pele: a.profile.skin?.url ? { url: a.profile.skin.url, fina: /slim/i.test(a.profile.skin.variant || '') } : null,
        });
    }
    return unicas(achadas);
}

/**
 * Contas do lancador oficial. O arquivo diz quem entrou; a ficha as vezes vem junto, as vezes fica trancada no cofre do Windows. O cofre nao e aberto:
 * sem ficha, a conta serve para provar que a pessoa tem o jogo e entra com o nome e a skin dela, sem os servidores que exigem login da Mojang.
 */
async function doOficial(pasta = lugares.oficial()) {
    if (!pasta) return [];
    const achadas = [];
    for (const n of ['launcher_accounts_microsoft_store.json', 'launcher_accounts.json']) {
        const j = await rede.lerJson(path.join(pasta, n));
        for (const [id, a] of Object.entries(j?.accounts || {})) {
            const p = a.minecraftProfile;
            if (!p?.id || !p.name || p.requiresProfileCreation) continue;
            achadas.push({ tipo: 'oficial', nome: p.name, uuid: traco(p.id), ativa: id === j.activeAccountLocalId, token: a.accessToken || '', vence: Date.parse(a.accessTokenExpiresAt) || 0, xuid: a.remoteId || '', cliente: '', renova: '', pele: null });
        }
    }
    return unicas(achadas);
}

const unicas = l => [...new Map(l.sort((a, b) => a.vence - b.vence || a.ativa - b.ativa).map(c => [c.uuid, c])).values()].sort((a, b) => b.ativa - a.ativa);

/** Recusas que so tiram a ficha: a conta continua sendo da pessoa e o servidor do FLOODBORN nao pede login da Mojang. */
const semFicha = e => ['venceu', 'microsoft', 'xbox', 'liberacao'].includes(e.tipo);

/** Perfil publico da Mojang: o nome e o numero batem? Devolve tambem a skin. */
async function publico(uuid) {
    const r = await rede.pedir('https://sessionserver.mojang.com/session/minecraft/profile/' + uuid.replace(/-/g, ''));
    if (r.status === 204 || r.status === 404) return null;
    if (!r.ok) throw new Error(`A Mojang respondeu ${r.status}.`);
    const j = await r.json(), t = JSON.parse(Buffer.from(j.properties?.find(p => p.name === 'textures')?.value || 'e30=', 'base64').toString()), s = t.textures?.SKIN;
    return { nome: j.name, uuid: traco(j.id), pele: s ? { url: s.url.replace(/^http:/, 'https:'), fina: s.metadata?.model === 'slim' } : null };
}

/** Skin de qualquer jogador pelo nome. */
async function peleDe(nome) {
    if (!nomeVale(nome)) throw new Recusa('Esse nome não existe no Minecraft.', 'nome');
    const r = await rede.pedir('https://api.mojang.com/users/profiles/minecraft/' + nome);
    if (r.status === 404 || r.status === 204) throw new Recusa(`Ninguém no Minecraft se chama ${nome}.`, 'nome');
    if (!r.ok) throw new Error(`A Mojang respondeu ${r.status}.`);
    const p = await publico((await r.json()).id);
    if (!p?.pele) throw new Recusa(`${p?.nome || nome} usa a skin padrão.`, 'nome');
    return p;
}

/** Confirma uma conta achada no computador. Devolve a conta que vale dali em diante; sem conexao com a Mojang nao ha confirmacao. */
async function confirmar(conta) {
    if (conta.token && conta.vence > agora() + 60000) {
        try { return { ...conta, ...await perfil(conta.token) }; } catch (e) { if (e.tipo !== 'venceu') throw e; }
    }
    if (conta.renova && conta.cliente) try { return await renovar({ ...conta, token: '' }); } catch (e) { if (!semFicha(e)) throw e; }
    const p = await publico(conta.uuid);
    if (!p) throw new Recusa('A Mojang não conhece esta conta.', 'sem_jogo');
    return { ...conta, ...p, token: '', vence: 0 };
}

// ---- O que fica guardado ------------------------------------------------------------------------------------------------

/** `cofre` tranca as fichas com a chave do usuario do sistema: { trancar(texto) -> texto, abrir(texto) -> texto }. */
class Contas {
    constructor(lugar, cofre) { this.arquivo = path.join(lugar.raiz, 'contas.json'); this.cofre = cofre; this.dono = null; this.lista = []; this.atual = ''; }
    async ler() {
        const j = await rede.lerJson(this.arquivo);
        if (!j) return this;
        this.dono = j.dono || null; this.atual = j.atual || '';
        this.lista = (j.lista || []).map(c => { let f = {}; try { if (c.trancado) f = JSON.parse(this.cofre.abrir(c.trancado)); } catch { /* outro usuario ou outro computador: entra de novo */ } const { trancado, ...resto } = c; return { ...resto, ...f }; });
        return this;
    }
    gravar() {
        const lista = this.lista.map(({ token, renova, ...c }) => {
            if (!token && !renova) return c;
            const trancado = this.cofre.trancar(JSON.stringify({ token, renova }));
            return trancado ? { ...c, trancado } : c;
        });
        // Um de cada vez: duas gravacoes juntas disputariam o mesmo arquivo.
        return this.fila = (this.fila || Promise.resolve()).catch(() => {}).then(() => rede.escrever(this.arquivo, JSON.stringify({ dono: this.dono, atual: this.atual, lista }, null, 1)));
    }
    get(id = this.atual) { return this.lista.find(c => c.id === id) || null; }
    /** Poe ou troca uma conta de verdade e, na primeira, libera o jogo offline. */
    async entrar(conta) {
        const c = { ...conta, id: conta.uuid }; delete c.ativa;
        const i = this.lista.findIndex(x => x.id === c.id);
        if (i < 0) this.lista.push(c); else this.lista[i] = { ...this.lista[i], ...c };
        this.dono ??= { nome: c.nome, uuid: c.uuid, desde: new Date().toISOString() };
        this.atual = c.id;
        await this.gravar();
        return c;
    }
    async offline(nome) {
        if (!this.dono) throw new Recusa('Entre uma vez com uma conta que tenha o Minecraft para liberar o jogo offline.', 'sem_dono');
        if (!nomeVale(nome)) throw new Recusa('O nome precisa ter de 3 a 16 letras, números ou _.', 'nome');
        const uuid = uuidDe(nome), id = 'offline-' + nome.toLowerCase();
        const velho = this.lista.find(c => c.id === id);
        if (velho) Object.assign(velho, { nome, uuid }); else this.lista.push({ id, tipo: 'offline', nome, uuid });
        this.atual = id;
        await this.gravar();
        return this.get();
    }
    async escolher(id) { if (this.get(id)) { this.atual = id; await this.gravar(); } }
    async sair(id) { this.lista = this.lista.filter(c => c.id !== id); if (this.atual === id) this.atual = this.lista[0]?.id || ''; await this.gravar(); }
    async trocar(conta) { const i = this.lista.findIndex(c => c.id === conta.id); if (i >= 0) { this.lista[i] = conta; await this.gravar(); } }
}

module.exports = { Contas, Recusa, semFicha, microsoft, renovar, confirmar, doPrism, doOficial, publico, peleDe, perfil, uuidDe, nomeVale, traco };
