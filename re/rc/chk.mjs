// chk.mjs GOLD [K0] [NF] : run the recompile (from the snapshot, or from checkpoint K0 of $CKDIR) and compare every frame's 512x256 surface with GOLD/frames.zl (re/gold.py).
// env SNAP (default ~/tmp/claude/mhc-agent/s/boot), CKDIR, ROWS (rows.json), DIAG=1 (bbox/max error of differing frames), PROG=n (progress every n frames), DUMP=k (writes ~/tmp/claude/mhc-agent/js_<k>.raw + gold_<k>.raw)
import fs from 'fs'; import zlib from 'zlib';
import * as R from './js/x86rt.mjs';
const G = await import(process.env.GEN || './js/mhc.gen.mjs');
import { createCore } from './core.mjs';
const [,, GOLD, K00, NF0] = process.argv, K0 = +(K00 || 0), NF = +(NF0 || 1e9), SNAP = process.env.SNAP || process.env.HOME + '/tmp/claude/mhc-agent/s/boot';
const rows = JSON.parse(fs.readFileSync(process.env.ROWS || new URL('../golden/rows.json', import.meta.url))).rows;
const core = createCore(R, G, rows); core.loadBase(JSON.parse(fs.readFileSync(SNAP + '.json')), fs.readFileSync(SNAP + '.bin'));
if (K0 > 0) { const D = process.env.CKDIR; const ck = JSON.parse(fs.readFileSync(D + '/ck.json')).list.find(c => c.k === K0); core.restore(ck.st, zlib.inflateRawSync(fs.readFileSync(D + '/ck/ck_' + K0 + '.bin'))); }
const gfd = fs.openSync(GOLD + '/frames.zl', 'r'), goff = []; { let o = 0; const h = Buffer.alloc(4), sz = fs.fstatSync(gfd).size; while (o + 4 <= sz) { fs.readSync(gfd, h, 0, 4, o); const n = h.readUInt32LE(0); if (o + 4 + n > sz) break; goff.push([o + 4, n]); o += 4 + n; } }
const GOFF = +(process.env.GOFF || 0); if (GOFF) { const a = []; goff.forEach((g, i) => { a[i + GOFF] = g; }); goff.length = 0; a.forEach((g, i) => { goff[i] = g; }); }   // GOFF=K: GOLD holds frames K.. (a segment, gold.py CKJS)
const gold = k => { const [o, n] = goff[k]; const z = Buffer.alloc(n); fs.readSync(gfd, z, 0, n, o); return zlib.inflateSync(z); };
const LIM = 0x6000000, CKS = process.env.CKSAVE; let base0 = null;   // CKSAVE=dir: checkpoints every 100 frames (same format as mkck.mjs) for restarting a long run
if (CKS) { fs.mkdirSync(CKS + '/ck', { recursive: true }); const b = Buffer.alloc(LIM), fd = fs.openSync(SNAP + '.bin'); JSON.parse(fs.readFileSync(SNAP + '.json')).pages.forEach((p, i) => fs.readSync(fd, b, p, 4096, i * 4096)); base0 = b; }
const saveCk = () => { const lim = Math.max(LIM, ((R.DSL.v >>> 0) + 4096) & ~4095), pg = [], parts = [], m = Buffer.from(R.m8.buffer, 0, lim);
  for (let p = 0; p < lim; p += 4096) { if (p >= LIM) { if (m.subarray(p, p + 4096).some(x => x)) { pg.push(p / 4096); parts.push(Buffer.from(m.subarray(p, p + 4096))); } continue; } if (m.compare(base0, p, p + 4096, p, p + 4096) === 0) continue; pg.push(p / 4096); parts.push(Buffer.from(m.subarray(p, p + 4096))); }
  const hd = Buffer.alloc(4 + pg.length * 4); hd.writeUInt32LE(pg.length, 0); pg.forEach((v, i) => hd.writeUInt32LE(v, 4 + i * 4));
  fs.writeFileSync(CKS + '/ck/ck_' + core.k + '.bin', zlib.deflateRawSync(Buffer.concat([hd, ...parts]), { level: 1 }));
  let j = { ck: 100, list: [] }; try { j = JSON.parse(fs.readFileSync(CKS + '/ck.json')); } catch (e) {} j.list = j.list.filter(c => c.k !== core.k); j.list.push({ k: core.k, st: core.getState() }); fs.writeFileSync(CKS + '/ck.json', JSON.stringify(j)); };
let ok = 0, bad = 0; const badl = [], fr = Buffer.alloc(512 * 256 * 4), t0 = Date.now();
core.setHook(k => {
  if (goff[k] === undefined) return; const g = gold(k); core.readSurf(fr);
  if (fr.equals(g)) ok++; else {
    bad++; let d = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, mx = 0; for (let i = 0; i < g.length; i++) if (fr[i] !== g[i]) { d++; const y = i >> 11, x = (i & 2047) >> 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); mx = Math.max(mx, Math.abs(fr[i] - g[i])); }
    badl.push([k, d]); if (bad <= +(process.env.NBAD || 5)) console.log('frame', k, 'differs in', d, 'bytes', process.env.DIAG ? `bbox x ${x0}-${x1} y ${y0}-${y1} max ${mx}` : '');
  }
  if (process.env.DUMP && k === +process.env.DUMP) { fs.writeFileSync(process.env.HOME + '/tmp/claude/mhc-agent/js_' + k + '.raw', fr); fs.writeFileSync(process.env.HOME + '/tmp/claude/mhc-agent/gold_' + k + '.raw', g); }
  if (process.env.PROG && k % +process.env.PROG === 0) console.log('progress', k, 'exact', ok, 'bad', bad, ((Date.now() - t0) / (k - K0 + 1)).toFixed(1), 'ms/frame');
});
try { while (core.k < K0 + NF && (process.env.RUN || core.k < goff.length)) { if (CKS && core.k % 100 === 0 && core.k > K0) saveCk(); core.step(); } }
catch (e) { console.log('STOP:', e.message.split('\n')[0], 'at frame', core.k); console.log((e.stack || '').split('\n').slice(1, 6).join('\n')); }
{ const r = []; for (const [f, d] of badl) { const l = r[r.length - 1]; if (l && f - l[1] <= 1) { l[1] = f; l[2] = Math.max(l[2], d); l[3]++; } else r.push([f, f, d, 1]); } if (r.length) console.log('bad ranges (first,last,maxbytes,count):', r.slice(0, 40).map(x => x.join(':')).join(' ')); }
console.log('frames', ok + bad, 'exact', ok, 'differing', bad, 'reached', core.k, ((Date.now() - t0) / Math.max(1, core.k - K0)).toFixed(1), 'ms/frame');
