'use strict';
// Le um arquivo de dentro de um jar sem abrir o resto (o maior do pacote passa de 70 MB).
const fsp = require('node:fs/promises'), zlib = require('node:zlib');
async function ler(jar, nome) {
    const f = await fsp.open(jar);
    try {
        const pega = async (de, n) => { const b = Buffer.alloc(n); const { bytesRead } = await f.read(b, 0, n, de); return b.subarray(0, bytesRead); };
        const { size } = await f.stat(), n = Math.min(size, 65557), fim = await pega(size - n, n), i = fim.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
        if (i < 0) throw new Error('Não é um jar.');
        const dir = await pega(fim.readUInt32LE(i + 16), fim.readUInt32LE(i + 12));
        for (let o = 0; o + 46 <= dir.length && dir.readUInt32LE(o) === 0x02014b50;) {
            const [nl, el, cl] = [dir.readUInt16LE(o + 28), dir.readUInt16LE(o + 30), dir.readUInt16LE(o + 32)];
            if (dir.toString('utf8', o + 46, o + 46 + nl) === nome) {
                const onde = dir.readUInt32LE(o + 42), h = await pega(onde, 30), b = await pega(onde + 30 + h.readUInt16LE(26) + h.readUInt16LE(28), dir.readUInt32LE(o + 20));
                return dir.readUInt16LE(o + 10) === 8 ? zlib.inflateRawSync(b) : b;
            }
            o += 46 + nl + el + cl;
        }
        return null;
    } finally { await f.close(); }
}
module.exports = { ler };
