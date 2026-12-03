// mkdelta.mjs CKDIR OUTDIR : web form of mkck.mjs checkpoints. ck/ck_<k>.bin holds every page that differs from the snapshot (110 MB in all); the player
// gets d/d_<k>.bin = only the pages that changed since checkpoint k-CK (+ the list of pages that went back to their snapshot content), 28 MB in all.
// Restoring checkpoint k = applying d_CK..d_k in order (worker.js keeps the page map, so seeking forward applies only the new deltas).
// Format (raw deflate): u32 n, u32 nr, n page numbers, nr reverted page numbers, n*4096 bytes.
import fs from 'fs'; import zlib from 'zlib';
const [,, D, O] = process.argv; fs.mkdirSync(O + '/d', { recursive: true });
const J = JSON.parse(fs.readFileSync(D + '/ck.json'));
const load = k => { const b = zlib.inflateRawSync(fs.readFileSync(D + '/ck/ck_' + k + '.bin')), n = b.readUInt32LE(0), m = new Map();
  for (let i = 0; i < n; i++) m.set(b.readUInt32LE(4 + i * 4), b.subarray(4 + n * 4 + i * 4096, 4 + n * 4 + (i + 1) * 4096)); return m; };
let prev = new Map(), tot = 0;
for (const c of J.list) { if (c.k === 0) continue;
  const m = load(c.k), ch = [], rv = [];
  for (const [p, d] of m) { const q = prev.get(p); if (!q || !q.equals(d)) ch.push(p); }
  for (const p of prev.keys()) if (!m.has(p)) rv.push(p);
  const h = Buffer.alloc(8 + 4 * (ch.length + rv.length)); h.writeUInt32LE(ch.length, 0); h.writeUInt32LE(rv.length, 4);
  ch.forEach((p, i) => h.writeUInt32LE(p, 8 + i * 4)); rv.forEach((p, i) => h.writeUInt32LE(p, 8 + (ch.length + i) * 4));
  const z = zlib.deflateRawSync(Buffer.concat([h, ...ch.map(p => m.get(p))]), { level: 9 }); fs.writeFileSync(O + '/d/d_' + c.k + '.bin', z); tot += z.length; prev = m; }
fs.writeFileSync(O + '/ck.json', JSON.stringify({ ck: J.ck, n: J.n, delta: true, list: J.list.map(c => ({ k: c.k, st: c.st, bytes: c.k ? fs.statSync(O + '/d/d_' + c.k + '.bin').size : 0 })) }));
console.log('deltas', J.list.length - 1, (tot / 1048576).toFixed(1), 'MB');
