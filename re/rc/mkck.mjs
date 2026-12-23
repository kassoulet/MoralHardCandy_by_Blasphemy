// mkck.mjs OUTDIR [NFRAMES] [CK] : one sequential pass from the snapshot; every CK frames (default 100) a checkpoint = guest pages (0..0x6000000) that differ
// from the snapshot + JS-side state (ck/ck_<k>.bin raw-deflated, ck.json).  A checkpoint k holds the state AFTER frame k-1, i.e. core.k === k: stepping renders frame k.
// env SNAP, GOLD (compare every frame with GOLD/frames.zl while going).
import fs from 'fs'; import zlib from 'zlib';
import * as R from './js/x86rt.mjs';
import * as G from './js/mhc.gen.mjs';
import { createCore } from './core.mjs';
const [,, OUT, N0, CK0] = process.argv, NF = +(N0 || 1e9), CK = +(CK0 || 100), SNAP = process.env.SNAP || process.env.HOME + '/tmp/claude/mhc-agent/s/boot';
const rows = JSON.parse(fs.readFileSync(new URL('../golden/rows.json', import.meta.url))).rows;
const j = JSON.parse(fs.readFileSync(SNAP + '.json')), bin = fs.readFileSync(SNAP + '.bin');
const core = createCore(R, G, rows); core.loadBase(j, bin);
const LIM = 0x6000000, base = Buffer.from(R.m8.slice(0, LIM));
fs.mkdirSync(OUT + '/ck', { recursive: true });
let gfd = null, goff = [];
if (process.env.GOLD) { gfd = fs.openSync(process.env.GOLD + '/frames.zl', 'r'); let o = 0; const h = Buffer.alloc(4), sz = fs.fstatSync(gfd).size; while (o + 4 <= sz) { fs.readSync(gfd, h, 0, 4, o); const n = h.readUInt32LE(0); if (o + 4 + n > sz) break; goff.push([o + 4, n]); o += 4 + n; } }
const gold = k => { const [o, n] = goff[k]; const z = Buffer.alloc(n); fs.readSync(gfd, z, 0, n, o); return zlib.inflateSync(z); };
const pagesDiff = () => {
  const lim = Math.max(LIM, ((R.DSL.v >>> 0) + 4096) & ~4095), pg = [], parts = [], m = Buffer.from(R.m8.buffer, 0, lim);
  for (let p = 0; p < lim; p += 4096) { if (p >= LIM) { if (m.subarray(p, p + 4096).some(x => x)) { pg.push(p / 4096); parts.push(Buffer.from(m.subarray(p, p + 4096))); } continue; } if (m.compare(base, p, p + 4096, p, p + 4096) === 0) continue; pg.push(p / 4096); parts.push(Buffer.from(m.subarray(p, p + 4096))); }
  const hd = Buffer.alloc(4 + pg.length * 4); hd.writeUInt32LE(pg.length, 0); pg.forEach((v, i) => hd.writeUInt32LE(v, 4 + i * 4));
  return zlib.deflateRawSync(Buffer.concat([hd, ...parts]), { level: 6 });
};
const meta = []; let bad = 0, cmp = 0; const t0 = Date.now(), fr = Buffer.alloc(512 * 256 * 4);
core.setHook(k => { if (gfd && goff[k]) { cmp++; core.readSurf(fr); if (!fr.equals(gold(k))) { bad++; if (bad < 6) console.log('frame', k, 'differs'); } } });
let err = null;
while (core.k < NF) {
  if (core.k % CK === 0) { const z = pagesDiff(); fs.writeFileSync(OUT + '/ck/ck_' + core.k + '.bin', z); meta.push({ k: core.k, bytes: z.length, st: core.getState() }); if (core.k % (CK * 10) === 0) console.log('ck', core.k, (z.length / 1048576).toFixed(2), 'MB', ((Date.now() - t0) / Math.max(1, core.k)).toFixed(1), 'ms/frame', 'bad', bad, 'of', cmp); }
  try { core.step(); } catch (e) { err = e; break; }
}
const nf = core.k;
fs.writeFileSync(OUT + '/ck.json', JSON.stringify({ ck: CK, n: nf, list: meta }));
console.log('done: frames', nf, 'compared', cmp, 'differing', bad, err ? 'STOP ' + err.message.split('\n')[0] : '');
