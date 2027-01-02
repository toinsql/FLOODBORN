'use strict';
// Minecraft + NeoForge: baixa o que falta da Mojang, roda o instalador oficial do NeoForge e monta o comando do jogo.
const fsp = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const { spawn } = require('node:child_process');
const rede = require('./rede'), java = require('./java'), { win, mac, prism, oficial } = require('./lugares');
const VERSOES = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const sistema = win ? 'windows' : mac ? 'osx' : 'linux';

/** 21.1.268 e o NeoForge da 1.21.1; 21.0.x, o da 1.21. */
const minecraftDo = neo => { const [a, b] = neo.split('.'); return b === '0' ? `1.${a}` : `1.${a}.${b}`; };

function vale(regras, opcoes = {}) {
    if (!regras) return true;
    let sim = false;
    for (const r of regras) {
        const o = r.os || {};
        if (o.name && o.name !== sistema) continue;
        if (o.arch && o.arch !== { x64: 'x86_64', ia32: 'x86' }[process.arch] && o.arch !== process.arch) continue;
        if (o.version && !new RegExp(o.version).test(os.release())) continue;
        if (r.features && !Object.entries(r.features).every(([k, v]) => !!opcoes[k] === v)) continue;
        sim = r.action === 'allow';
    }
    return sim;
}

/** Outros lugares do computador com os mesmos arquivos: quem ja joga nao baixa meio giga de novo. */
function vizinhos() {
    const v = prism().map(p => ({ recursos: path.join(p, 'assets'), bibliotecas: path.join(p, 'libraries') }));
    if (oficial()) v.push({ recursos: path.join(oficial(), 'assets'), bibliotecas: path.join(oficial(), 'libraries') });
    return v;
}
const perto = (tipo, base, lista) => async i => { const rel = path.relative(base, i.para); for (const v of lista) { const p = path.join(v[tipo], rel); if (await rede.existe(p)) return p; } return null; };

async function vanilla(lugar, versao) {
    const arq = path.join(lugar.versoes, versao, versao + '.json');
    let j = await rede.lerJson(arq);
    if (!j) {
        const v = (await rede.json(VERSOES)).versions.find(x => x.id === versao);
        if (!v) throw new Error(`A Mojang não tem o Minecraft ${versao}.`);
        await rede.um({ url: v.url, para: arq, sha1: v.sha1 });
        j = await rede.lerJson(arq);
    }
    return j;
}

const bibliotecas = (lugar, j) => j.libraries.filter(l => vale(l.rules) && l.downloads?.artifact).map(l => ({ ...l.downloads.artifact, nome: l.name, para: path.join(lugar.bibliotecas, ...l.downloads.artifact.path.split('/')), tamanho: l.downloads.artifact.size }));

/** Deixa Minecraft e NeoForge prontos. Devolve os dois arquivos de versao e a pasta do Java. */
async function preparar(lugar, neo, passo) {
    const mc = minecraftDo(neo), viz = vizinhos();
    passo('Conferindo o Minecraft ' + mc);
    const v = await vanilla(lugar, mc);
    const pastaJava = await java.garantir(lugar, v.javaVersion.component, (a, b) => passo('Baixando o Java do Minecraft', a, b));
    await rede.lista([...bibliotecas(lugar, v), { url: v.downloads.client.url, sha1: v.downloads.client.sha1, tamanho: v.downloads.client.size, para: path.join(lugar.versoes, mc, mc + '.jar') }],
        { avanco: (a, b) => passo('Baixando o Minecraft ' + mc, a, b), perto: perto('bibliotecas', lugar.bibliotecas, viz) });
    const indice = path.join(lugar.recursos, 'indexes', v.assetIndex.id + '.json');
    if (!await rede.existe(indice)) await rede.um({ url: v.assetIndex.url, para: indice, sha1: v.assetIndex.sha1 });
    const objetos = Object.values((await rede.lerJson(indice, { objects: {} })).objects).map(o => ({ url: `https://resources.download.minecraft.net/${o.hash.slice(0, 2)}/${o.hash}`, sha1: o.hash, tamanho: o.size, para: path.join(lugar.recursos, 'objects', o.hash.slice(0, 2), o.hash) }));
    await rede.lista(objetos, { juntos: 24, avanco: (a, b) => passo('Baixando sons e texturas', a, b), perto: perto('recursos', lugar.recursos, viz) });
    const n = await neoforge(lugar, neo, pastaJava, passo);
    const jar = path.join(lugar.versoes, n.id, n.id + '.jar');
    if ((await rede.existe(jar))?.size !== v.downloads.client.size) await fsp.copyFile(path.join(lugar.versoes, mc, mc + '.jar'), jar);
    return { mc, vanilla: v, neoforge: n, java: pastaJava };
}

async function neoforge(lugar, neo, pastaJava, passo) {
    const id = 'neoforge-' + neo, arq = path.join(lugar.versoes, id, id + '.json'), marca = path.join(lugar.versoes, id, 'pronto.txt');
    let j = await rede.lerJson(arq);
    if (!j || !await rede.existe(marca) || !(await Promise.all(bibliotecas(lugar, j).map(b => rede.existe(b.para)))).every(Boolean)) {
        const inst = path.join(lugar.raiz, 'baixando', id + '-installer.jar'), url = `https://maven.neoforged.net/releases/net/neoforged/neoforge/${neo}/neoforge-${neo}-installer.jar`;
        passo('Baixando o NeoForge ' + neo);
        await rede.um({ url, para: inst, sha1: (await rede.texto(url + '.sha1')).trim() });
        // O instalador so aceita uma pasta com cara de .minecraft.
        const perfis = path.join(lugar.mine, 'launcher_profiles.json');
        if (!await rede.existe(perfis)) await rede.escrever(perfis, '{"profiles":{}}');
        passo('Montando o NeoForge');
        let diario = '';
        const codigo = await new Promise((ok, erro) => {
            const p = spawn(java.programa(pastaJava), ['-Djava.awt.headless=true', '-jar', inst, '--installClient', lugar.mine], { cwd: path.dirname(inst), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
            for (const s of [p.stdout, p.stderr]) s.on('data', b => { diario = (diario + b).slice(-4000); });
            p.on('error', erro); p.on('close', ok);
        });
        if (codigo !== 0) throw new Error('O NeoForge não instalou.\n' + diario.trim().split('\n').slice(-4).join('\n'));
        await fsp.rm(path.dirname(inst), { recursive: true, force: true });
        j = await rede.lerJson(arq);
        if (!j) throw new Error('O instalador do NeoForge não deixou a versão pronta.');
        await rede.escrever(marca, neo);
    }
    return j;
}

/** Memoria em MB, a mesma conta do atualizador. */
function memoriaPara(total = Math.floor(os.totalmem() / 1048576)) {
    const quer = total < 10000 ? 3000 : total < 14000 ? 4500 : 6000;
    return Math.max(3000, Math.min(quer, Math.floor(total / 2)));
}

// Os mesmos argumentos que o pacote usa no Prism (Atualizador.JAVA).
const JAVA = '-XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:ReservedCodeCacheSize=512m -XX:G1HeapRegionSize=4M -XX:G1NewSizePercent=12 -XX:G1MaxNewSizePercent=25 -XX:G1ReservePercent=15 -XX:MaxGCPauseMillis=40 -XX:G1MixedGCCountTarget=4 -XX:-G1UseAdaptiveIHOP -XX:InitiatingHeapOccupancyPercent=67 -XX:-ClassUnloadingWithConcurrentMark -XX:SweeperThreshold=100 -XX:MetaspaceSize=1g -XX:+ParallelRefProcEnabled -XX:+PerfDisableSharedMem'.split(' ');

/** Lista de argumentos do jogo, sem o programa java. `conta`: { nome, uuid, token, xuid, cliente }. */
function comando(lugar, p, conta, { memoria = memoriaPara(), largura, altura } = {}) {
    const v = p.vanilla, n = p.neoforge, chave = nome => nome.split(':').filter((_, i) => i !== 2).join(':');
    const libs = new Map();
    // A biblioteca do NeoForge ganha da mesma biblioteca do Minecraft.
    for (const l of [...bibliotecas(lugar, v), ...bibliotecas(lugar, n)]) libs.set(chave(l.nome), l.para);
    // O jar do Minecraft vai com o nome da versao do NeoForge, como no lancador oficial: o NeoForge o ignora pelo nome (ignoreList), e o
    // CustomSkinLoader le nele a versao do jogo. Sem ele, o jogo cai ao abrir.
    const caminho = [...new Set(libs.values()), path.join(lugar.versoes, n.id, n.id + '.jar')];
    const troca = {
        auth_player_name: conta.nome, auth_uuid: conta.uuid.replace(/-/g, ''), auth_access_token: conta.token || '0', auth_xuid: conta.xuid || '0', clientid: conta.cliente || '0', user_type: conta.token ? 'msa' : 'legacy',
        version_name: n.id, version_type: 'release', game_directory: lugar.jogo, assets_root: lugar.recursos, assets_index_name: v.assetIndex.id, natives_directory: path.join(lugar.mine, 'natives'),
        launcher_name: 'FLOODBORN', launcher_version: '1', classpath: caminho.join(path.delimiter), library_directory: lugar.bibliotecas, classpath_separator: path.delimiter, resolution_width: largura, resolution_height: altura,
    };
    const opcoes = { has_custom_resolution: !!(largura && altura) };
    const abre = lista => (lista || []).flatMap(a => typeof a === 'string' ? [a] : vale(a.rules, opcoes) ? [].concat(a.value) : []).map(a => a.replace(/\$\{(\w+)\}/g, (t, k) => troca[k] ?? t));
    return ['-Xms1024m', `-Xmx${memoria}m`, ...JAVA, ...(memoria <= 3000 ? ['-XX:SoftRefLRUPolicyMSPerMB=50'] : []), ...abre(v.arguments.jvm), ...abre(n.arguments.jvm), n.mainClass, ...abre(v.arguments.game), ...abre(n.arguments.game)];
}

/** Abre o jogo solto do lancador: fechar o lancador nao fecha o jogo. */
async function abrir(lugar, p, conta, opcoes) {
    await fsp.mkdir(path.join(lugar.mine, 'natives'), { recursive: true });
    const saida = await fsp.open(path.join(lugar.raiz, 'jogo.log'), 'w');
    const filho = spawn(java.programa(p.java, true), comando(lugar, p, conta, opcoes), { cwd: lugar.jogo, env: java.ambiente(), detached: true, windowsHide: false, stdio: ['ignore', saida.fd, saida.fd] });
    await new Promise((ok, erro) => { filho.once('spawn', ok); filho.once('error', erro); }).finally(() => saida.close());
    return filho;
}

module.exports = { preparar, comando, abrir, memoriaPara, minecraftDo, vale };
