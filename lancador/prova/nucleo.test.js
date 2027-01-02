'use strict';
const { test, beforeEach, afterEach } = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const rede = require('../nucleo/rede'), contas = require('../nucleo/contas'), jogo = require('../nucleo/jogo'), peles = require('../nucleo/peles'), mudanca = require('../nucleo/mudanca'), zip = require('../nucleo/zip'), { nossa } = require('../nucleo/lugares');

let pasta, lugar, chamadas;
beforeEach(() => { pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'fb-')); lugar = nossa(path.join(pasta, 'raiz')); chamadas = []; });
afterEach(() => { fs.rmSync(pasta, { recursive: true, force: true }); rede.usar((...a) => fetch(...a)); });
const por = (p, x) => { const f = path.join(pasta, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.isBuffer(x) || typeof x === 'string' ? x : JSON.stringify(x)); return f; };
const ok = (j, s = 200) => new Response(s === 204 ? null : JSON.stringify(j), { status: s });
/** Rede de mentira: { 'trecho do endereco': resposta ou funcao }. */
const fingir = mapa => rede.usar(async (u, o = {}) => { chamadas.push([u, o]); for (const [k, v] of Object.entries(mapa)) if (u.includes(k)) return typeof v === 'function' ? v(u, o) : v.clone(); throw new TypeError('sem rede: ' + u); });
const ID = '069a79f444e94726a5befca90e38aaf5', PERFIL = { id: ID, name: 'Notch', skins: [{ state: 'ACTIVE', url: 'http://textures.minecraft.net/texture/a', variant: 'SLIM' }] };
const MOJANG = { 'user.auth.xboxlive.com': ok({ Token: 'xbl' }), 'xsts.auth': ok({ Token: 'xsts', DisplayClaims: { xui: [{ uhs: 'u1', xid: '9' }] } }), login_with_xbox: ok({ access_token: 'mc', expires_in: 86400 }), 'minecraft/profile': ok(PERFIL) };
const cofre = { trancar: t => Buffer.from(t).toString('base64url').split('').reverse().join(''), abrir: t => Buffer.from(t.split('').reverse().join(''), 'base64url').toString() };
const png = (w = 64, h = 64, n = 200) => { const b = Buffer.alloc(n); Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(b); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };

test('numero offline e o mesmo que o servidor calcula', () => {
    assert.equal(contas.uuidDe('Notch'), 'b50ad385-829d-3141-a216-7e7d7539ba7f');
    assert.equal(contas.uuidDe('CapitaoTeste'), 'abc2489e-3a27-3b4a-9d18-a26a6341cf31'); // visto dentro do jogo
});

test('primeiro acesso offline guarda nome e skin sem consultar a rede', async () => {
    fingir({});
    const c = await new contas.Contas(lugar, cofre).ler();
    for (const n of ['ab', 'nome com espaco', 'Zé_do_mar', 'x'.repeat(17), null]) await assert.rejects(c.offline(n), { tipo: 'nome' });
    assert.equal(c.lista.length, 0);
    await c.offline('Marujo_1', 'corsaria');
    const d = await new contas.Contas(lugar, cofre).ler();
    assert.deepEqual(d.get(), { id: 'offline-marujo_1', tipo: 'offline', nome: 'Marujo_1', uuid: contas.uuidDe('Marujo_1'), veste: 'corsaria' });
    assert.deepEqual(chamadas, []);
});

test('contas online e offline convivem e as fichas nao ficam a vista', async () => {
    const c = await new contas.Contas(lugar, cofre).ler();
    await c.entrar({ tipo: 'microsoft', nome: 'Notch', uuid: contas.traco(ID), token: 'SEGREDO1', renova: 'SEGREDO2', vence: 5 });
    await c.offline('Marujo'); await c.offline('MARUJO');
    assert.equal(c.lista.length, 2); assert.equal(c.get().uuid, contas.uuidDe('MARUJO'));
    assert.doesNotMatch(fs.readFileSync(c.arquivo, 'utf8'), /SEGREDO/);
    const d = await new contas.Contas(lugar, cofre).ler();
    assert.equal(d.get(contas.traco(ID)).renova, 'SEGREDO2'); assert.equal(d.atual, 'offline-marujo');
    await d.sair(contas.traco(ID)); await d.offline('Outro_1');
    // Cofre de outro usuario: a conta fica, sem ficha.
    await d.entrar({ tipo: 'prism', nome: 'B', uuid: '2', token: 'x', renova: 'y' });
    const e = await new contas.Contas(lugar, { ...cofre, abrir() { throw new Error(); } }).ler();
    assert.equal(e.get('2').token, undefined);
});

test('login da Microsoft: navegador, volta local, PKCE e perfil', async () => {
    let desafio;
    fingir({ ...MOJANG, '/oauth2/v2.0/token': (u, o) => { const q = new URLSearchParams(o.body); assert.equal(q.get('code'), 'cod'); assert.equal(crypto.createHash('sha256').update(q.get('code_verifier')).digest('base64url'), desafio); return ok({ access_token: 'ms', refresh_token: 'rt' }); } });
    const chamar = u => new Promise((r, x) => http.get(u, s => { s.resume(); s.on('end', () => r(s.statusCode)); }).on('error', x));
    const c = await contas.microsoft('meu-id', async u => {
        const q = new URL(u).searchParams, volta = q.get('redirect_uri'); desafio = q.get('code_challenge');
        assert.equal(await chamar(`${volta}/?code=falso&state=errado`), 404); // resposta que nao pedimos
        chamar(`${volta}/?code=cod&state=${q.get('state')}`);
    });
    assert.equal(c.nome, 'Notch'); assert.equal(c.uuid, contas.traco(ID)); assert.equal(c.renova, 'rt'); assert.equal(c.pele.fina, true); assert.ok(c.vence > Date.now());
    assert.match(JSON.parse(chamadas.find(([u]) => u.includes('user.auth'))[1].body).Properties.RpsTicket, /^d=ms$/);
});

test('login: cancelar, conta sem o jogo, launcher sem liberacao e sem cliente', async () => {
    const corte = new AbortController(); fingir({});
    await assert.rejects(contas.microsoft('id', async () => corte.abort(), { sinal: corte.signal }), { tipo: 'cancelado' });
    await assert.rejects(contas.microsoft('', async () => {}), { tipo: 'sem_cliente' });
    const base = { renova: 'r', cliente: 'c' }, t = { '/oauth2/v2.0/token': ok({ access_token: 'ms' }) };
    fingir({ ...MOJANG, ...t, 'minecraft/profile': ok({}, 404) }); await assert.rejects(contas.renovar(base), { tipo: 'sem_jogo' });
    fingir({ ...MOJANG, ...t, login_with_xbox: ok({}, 403) }); await assert.rejects(contas.renovar(base), { tipo: 'liberacao' });
    fingir({ ...MOJANG, ...t, 'xsts.auth': ok({ XErr: 2148916238 }, 401) }); await assert.rejects(contas.renovar(base), /menor de idade/);
});

test('contas do Prism e do launcher oficial', async () => {
    const conta = (nome, id, x = {}) => ({ type: 'MSA', 'msa-client-id': 'prism', msa: { refresh_token: 'rt' }, ygg: { token: 'velha', exp: 1 }, entitlement: { ownsMinecraft: true }, profile: { id, name: nome }, ...x });
    por('Prism/accounts.json', { formatVersion: 3, accounts: [conta('Um', 'a'.repeat(32)), conta('Notch', ID, { active: true }), conta('Demo', 'b'.repeat(32), { entitlement: { ownsMinecraft: false } }), { type: 'Offline', profile: { id: 'c'.repeat(32), name: 'Off' } }] });
    const p = await contas.doPrism([path.join(pasta, 'Prism')]);
    assert.deepEqual(p.map(c => c.nome), ['Notch', 'Um']);
    fingir({ ...MOJANG, '/oauth2/v2.0/token': (u, o) => { assert.equal(new URLSearchParams(o.body).get('client_id'), 'prism'); return ok({ access_token: 'ms', refresh_token: 'novo' }); } });
    const c = await contas.confirmar(p[0]); assert.equal(c.token, 'mc'); assert.equal(c.renova, 'novo');
    // Login do Prism vencido: vale a identidade, sem ficha.
    const publico = { sessionserver: ok({ id: ID, name: 'Notch', properties: [{ name: 'textures', value: Buffer.from(JSON.stringify({ textures: { SKIN: { url: 'http://textures.minecraft.net/texture/b' } } })).toString('base64') }] }) };
    fingir({ ...publico, '/oauth2/v2.0/token': ok({ error: 'invalid_grant' }, 400) });
    const v = await contas.confirmar(p[0]); assert.equal(v.token, ''); assert.equal(v.nome, 'Notch'); assert.equal(v.pele.url, 'https://textures.minecraft.net/texture/b');

    por('mc/launcher_accounts_microsoft_store.json', { activeAccountLocalId: 'x', accounts: { x: { accessToken: '', minecraftProfile: { id: ID, name: 'Notch' } }, y: { minecraftProfile: { id: '', name: '', requiresProfileCreation: true } } } });
    const o = await contas.doOficial(path.join(pasta, 'mc')); assert.equal(o.length, 1);
    fingir(publico); assert.equal((await contas.confirmar(o[0])).nome, 'Notch');
    fingir({ sessionserver: ok(null, 204) }); await assert.rejects(contas.confirmar(o[0]), { tipo: 'sem_jogo' });
    fingir({}); await assert.rejects(contas.confirmar(o[0]), rede.SemRede); // sem internet nao ha confirmacao
});

test('skin vestida e skin trocada dentro do jogo', async () => {
    const g = await new peles.Peles(lugar, path.join(__dirname, '../tela/arte/peles')).ler();
    assert.equal(g.lista.length, 6); assert.ok(g.lista.every(p => peles.vale(p.png)));
    const alvo = path.join(lugar.jogo, 'config/tpirateswg'), corsaria = g.get('corsaria');
    await peles.vestir(lugar, corsaria);
    assert.ok(fs.readFileSync(path.join(alvo, 'pele.png')).equals(corsaria.png)); assert.ok(fs.existsSync(path.join(alvo, 'pele_fina.txt')));
    assert.equal(await peles.trocadaNoJogo(lugar), null);
    fs.writeFileSync(path.join(alvo, 'pele.png'), png()); fs.rmSync(path.join(alvo, 'pele_fina.txt'));
    const t = await peles.trocadaNoJogo(lugar); assert.equal(t.fina, false); assert.ok(t.png.equals(png()));
    await peles.vestir(lugar, null); assert.ok(!fs.existsSync(path.join(alvo, 'pele.png')));
    for (const b of [png(128, 128), png(64, 64, 30000), Buffer.from('oi'), png(64, 48)]) await assert.rejects(g.guardar(b, 'x'));
    const a = await g.guardar(png(), 'Minha', true), b = await g.guardar(png(), 'Outro nome', false); assert.equal(a.id, b.id);
    assert.equal((await new peles.Peles(lugar, '/nada').ler()).lista[0].nome, 'Outro nome');
});

test('trazer a instancia do Prism', async () => {
    const i = 'Prism/instances/FLOODBORN/.minecraft/';
    por('Prism/prismlauncher.cfg', '[General]\nInstanceDir=instances\n'); por(i + 'floodborn/versao.txt', '1'); por(i + 'saves/Mar/level.dat', 'mundo'); por(i + 'saves/Mar/session.lock', 'x'); por(i + 'logs/latest.log', 'x'); por(i + 'mods/a.jar', 'jar'); por('Prism/instances/Outra/.minecraft/options.txt', 'x');
    const [a, ...resto] = await mudanca.procurar([path.join(pasta, 'Prism')]); assert.equal(resto.length, 0); assert.equal(a.mundos, 1);
    let fim; await mudanca.trazer(a.pasta, lugar, (x, y) => { fim = [x, y]; }); assert.equal(fim[0], fim[1]);
    assert.equal(fs.readFileSync(path.join(lugar.jogo, 'saves/Mar/level.dat'), 'utf8'), 'mundo');
    assert.ok(!fs.existsSync(path.join(lugar.jogo, 'logs')) && !fs.existsSync(path.join(lugar.jogo, 'saves/Mar/session.lock')) && fs.existsSync(path.join(a.pasta, 'mods/a.jar')));
    await assert.rejects(mudanca.trazer(a.pasta, lugar), /já está instalado/);
});

test('baixar: confere a assinatura, tenta de novo e aproveita copia do computador', async () => {
    const dado = Buffer.from('conteudo'), sha1 = crypto.createHash('sha1').update(dado).digest('hex'), para = n => path.join(lugar.raiz, n); let vez = 0;
    rede.usar(async () => ++vez < 2 ? new Response('conteudx') : new Response(dado));
    await rede.lista([{ url: 'https://x/a', para: para('a'), sha1, tamanho: 8 }]); assert.equal(vez, 2); assert.equal(fs.readFileSync(para('a'), 'utf8'), 'conteudo');
    rede.usar(async () => { throw new Error('nao devia baixar'); });
    assert.equal(await rede.lista([{ url: 'https://x/a', para: para('a'), sha1, tamanho: 8 }]), 0);
    await rede.lista([{ url: 'https://x/b', para: para('b'), sha1, tamanho: 8 }], { perto: async () => para('a') });
    rede.usar(async () => new Response('', { status: 404 })); await assert.rejects(rede.um({ url: 'https://x/c', para: para('c') }), /404/);
    assert.deepEqual(fs.readdirSync(lugar.raiz).sort(), ['a', 'b']);
});

test('manifesto: insiste quando o GitHub tropeca, desiste quando nao existe', async () => {
    let vez = 0; rede.usar(async () => ++vez < 3 ? new Response('', { status: 503 }) : new Response('floodborn'));
    assert.equal(await rede.texto('https://x/m'), 'floodborn'); assert.equal(vez, 3);
    vez = 0; rede.usar(async () => { vez++; return new Response('', { status: 404 }); }); await assert.rejects(rede.texto('https://x/m'), /404/); assert.equal(vez, 1);
});

test('versao, regras, memoria e comando do jogo', () => {
    assert.equal(jogo.minecraftDo('21.1.268'), '1.21.1'); assert.equal(jogo.minecraftDo('21.0.5'), '1.21');
    assert.deepEqual([8000, 12000, 16000, 64000].map(jogo.memoriaPara), [3000, 4500, 6000, 6000]);
    assert.equal(jogo.vale([{ action: 'allow', features: { has_custom_resolution: true } }]), false); assert.equal(jogo.vale([{ action: 'allow' }, { action: 'disallow', os: { name: { win32: 'windows', darwin: 'osx' }[process.platform] || 'linux' } }]), false);
    const lib = (n, p) => ({ name: n, downloads: { artifact: { path: p, size: 1 } } });
    const p = { vanilla: { assetIndex: { id: '17' }, libraries: [lib('a:b:1', 'a/b-1.jar'), lib('a:n:1:natives', 'a/n.jar')], arguments: { jvm: ['-cp', '${classpath}'], game: ['--username', '${auth_player_name}', '--accessToken', '${auth_access_token}', '--gameDir', '${game_directory}'] } }, neoforge: { id: 'neoforge-21.1.268', mainClass: 'M', libraries: [lib('a:b:2', 'a/b-2.jar')], arguments: { jvm: ['-DignoreList=${version_name}.jar'], game: ['--fml'] } } };
    const c = jogo.comando(lugar, p, { nome: 'Marujo', uuid: contas.uuidDe('Marujo') }, { memoria: 3000 }), cp = c[c.indexOf('-cp') + 1].split(path.delimiter).map(x => path.basename(x));
    assert.deepEqual(cp, ['b-2.jar', 'n.jar', 'neoforge-21.1.268.jar']); assert.equal(c[c.indexOf('--accessToken') + 1], '0'); assert.equal(c[c.indexOf('--gameDir') + 1], lugar.jogo); assert.ok(c.includes('-DignoreList=neoforge-21.1.268.jar') && c.includes('-Xmx3000m') && !c.some(x => x.includes('${')));
});

test('o lancador abre o jogo com os mesmos argumentos que o atualizador poe no Prism', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '../../atualizador/floodborn/Atualizador.java'), 'utf8'), [, antes, depois] = fonte.match(/JAVA_START = "([^"]*)", JAVA_END = "([^"]*)"/), meio = fonte.match(/static final String JAVA = JAVA_START \+ "([^"]*)" \+ JAVA_END/)[1];
    const c = jogo.comando(lugar, { vanilla: { assetIndex: { id: '17' }, libraries: [], arguments: { jvm: [], game: [] } }, neoforge: { id: 'n', libraries: [], arguments: { jvm: [], game: [] } } }, { nome: 'Marujo', uuid: contas.uuidDe('Marujo') }, { memoria: 4500 });
    assert.equal(c.filter(a => String(a).startsWith('-XX:')).join(' '), antes + meio + depois);
});

test('le um arquivo de dentro do jar', async () => {
    assert.match((await zip.ler(path.join(__dirname, '../../atualizador.jar'), 'META-INF/MANIFEST.MF')).toString(), /Main-Class: floodborn.Atualizador/);
    assert.equal(await zip.ler(path.join(__dirname, '../../atualizador.jar'), 'nada'), null);
});

test('o relatorio de desempenho vai para Downloads com a data no nome', async () => {
    const { baixar } = require('../nucleo/desempenho'), d = path.join(pasta, 'Downloads');
    await assert.rejects(baixar(lugar, d), /Ainda não há relatório/);
    const f = path.join(lugar.jogo, 'floodborn/desempenho.txt'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, 'quadros'); fs.utimesSync(f, new Date(2027, 0, 2, 9, 5), new Date(2027, 0, 2, 9, 5));
    const p = await baixar(lugar, d); assert.equal(path.basename(p), 'FLOODBORN-desempenho-2027-01-02-09h05.txt'); assert.equal(fs.readFileSync(p, 'utf8'), 'quadros'); assert.ok(fs.existsSync(f));
});
