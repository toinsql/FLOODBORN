'use strict';
// Onde cada coisa mora em cada sistema.
const path = require('node:path'), os = require('node:os'), fs = require('node:fs');
const casa = os.homedir(), env = process.env;
const win = process.platform === 'win32', mac = process.platform === 'darwin';
const dados = () => win ? env.APPDATA || path.join(casa, 'AppData/Roaming') : mac ? path.join(casa, 'Library/Application Support') : env.XDG_DATA_HOME || path.join(casa, '.local/share');

/** Pasta de tudo do FLOODBORN. `jogo` e a pasta do jogo (mods, saves); o resto e Java, bibliotecas e recursos do Minecraft. */
function nossa(raiz = env.FLOODBORN_PASTA || path.join(dados(), win ? '.floodborn' : 'floodborn')) {
    const r = path.resolve(raiz);
    return { raiz: r, jogo: path.join(r, 'jogo'), java: path.join(r, 'java'), mine: path.join(r, 'minecraft'), bibliotecas: path.join(r, 'minecraft/libraries'), versoes: path.join(r, 'minecraft/versions'), recursos: path.join(r, 'minecraft/assets') };
}

/** Pastas de dados do Prism que existem neste computador. */
function prism() {
    const d = [path.join(dados(), 'PrismLauncher')];
    if (win) d.push(path.join(casa, 'scoop/persist/prismlauncher'), path.join(env.LOCALAPPDATA || path.join(casa, 'AppData/Local'), 'Programs/PrismLauncher'));
    else if (!mac) d.push(path.join(casa, '.var/app/org.prismlauncher.PrismLauncher/data/PrismLauncher'));
    return d.filter(p => fs.existsSync(path.join(p, 'accounts.json')) || fs.existsSync(path.join(p, 'instances')));
}

/** Pasta .minecraft do lancador oficial. */
function oficial() {
    const p = win ? path.join(dados(), '.minecraft') : mac ? path.join(dados(), 'minecraft') : path.join(casa, '.minecraft');
    return fs.existsSync(p) ? p : null;
}

module.exports = { nossa, prism, oficial, win, mac };
