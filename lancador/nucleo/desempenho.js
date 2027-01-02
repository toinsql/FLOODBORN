'use strict';
// O relatorio que o jogo grava quando passa um tempo abaixo de 30 quadros (FbReport, no tpirateswg).
const path = require('node:path'), fsp = require('node:fs/promises');

/** Copia o relatorio para `destino`, com a data dele no nome. Devolve o arquivo copiado. */
async function baixar(lugar, destino) {
    const de = path.join(lugar.jogo, 'floodborn/desempenho.txt'); let s;
    try { s = await fsp.stat(de); } catch (x) { if (x.code !== 'ENOENT') throw x; }
    if (!s?.size) throw new Error('Ainda não há relatório. O jogo grava um quando passa uns 15 segundos abaixo de 30 quadros, depois do primeiro minuto no mundo.');
    const d = s.mtime, n = x => String(x).padStart(2, '0');
    const para = path.join(destino, `FLOODBORN-desempenho-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}-${n(d.getHours())}h${n(d.getMinutes())}.txt`);
    await fsp.mkdir(destino, { recursive: true }); await fsp.copyFile(de, para);
    return para;
}
module.exports = { baixar };
