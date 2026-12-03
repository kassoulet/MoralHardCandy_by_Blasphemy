// node re/rc/wtest.mjs GOLD SEG1,SEG2,... : run the player's worker (web/recompile/worker.js, built by mkweb.sh) in node with a fetch shim and compare the frames
// of the requested segments with GOLD/frames.zl (re/gold.py output from frame 0). Checks the delta checkpoints and the restore/seek path of the web build.
import fs from 'fs'; import zlib from 'zlib';
const W = new URL('../../web/recompile/', import.meta.url).pathname;
globalThis.fetch = async u => new Response(fs.readFileSync(W + u));
const G = process.argv[2] + '/frames.zl', gfd = fs.openSync(G, 'r'), goff = []; { let o = 0; const h = Buffer.alloc(4), sz = fs.fstatSync(gfd).size; while (o + 4 <= sz) { fs.readSync(gfd, h, 0, 4, o); const n = h.readUInt32LE(0); if (o + 4 + n > sz) break; goff.push([o + 4, n]); o += 4 + n; } }
const gold = k => { const [o, n] = goff[k]; const z = Buffer.alloc(n); fs.readSync(gfd, z, 0, n, o); return zlib.inflateSync(z); };
const segs = process.argv[3].split(',').map(Number); let i = 0, ok = 0, bad = 0, nc = 0; const t0 = Date.now();
globalThis.onmessage = null;
globalThis.postMessage = m => {
  if (m.ready) { console.log('ready', m.n, m.ck, Date.now() - t0, 'ms'); onmessage({ data: { seg: segs[i] } }); }
  else if (m.f) { if (goff[m.k]) { Buffer.from(m.f).equals(gold(m.k)) ? ok++ : bad++; } else nc++; }
  else if (m.done !== undefined) { console.log('seg', m.done, 'exact', ok, 'differing', bad, 'no golden', nc, Date.now() - t0, 'ms'); ok = bad = nc = 0; if (++i < segs.length) onmessage({ data: { seg: segs[i] } }); else process.exit(0); }
};
await import(W + 'worker.js');
