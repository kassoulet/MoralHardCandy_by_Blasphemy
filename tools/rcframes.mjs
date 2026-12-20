// node tools/rcframes.mjs OUTDIR SEG1,SEG2,... : run the recompile's player worker (re/oracle/recompile/worker.js, moved out of web/ at the cut-over) in node and write each frame k of the requested
// 100-frame segments to OUTDIR/kNNNNN.bgrx.z (512x256 BGRX, deflate). Offline reference for the readable ports (the recompile is bit-exact vs the original
// run under Unicorn on all 6369 frames, CW 0x127f, frame k at t = k*0.04 on the gold.py schedule).
// RCW=DIR: another recompile directory, e.g. a copy whose rows.json is `re/xmtime.py --loops` and whose ck.json keeps only checkpoint 0 (n = 7981): the loop schedule (re/NOTES.md Session 30).
import fs from 'fs'; import zlib from 'zlib';
const W = process.env.RCW || new URL('../re/oracle/recompile/', import.meta.url).pathname, out = process.argv[2], segs = process.argv[3].split(',').map(Number);
fs.mkdirSync(out, { recursive: true });
globalThis.fetch = async u => new Response(fs.readFileSync(W + u));
let i = 0; const t0 = Date.now(); globalThis.onmessage = null;
globalThis.postMessage = m => {
  if (m.ready) onmessage({ data: { seg: segs[i] } });
  else if (m.f) fs.writeFileSync(`${out}/k${String(m.k).padStart(5, '0')}.bgrx.z`, zlib.deflateSync(Buffer.from(m.f), { level: 1 }));
  else if (m.done !== undefined) { console.log('seg', m.done, Date.now() - t0, 'ms'); if (++i < segs.length) onmessage({ data: { seg: segs[i] } }); else process.exit(0); }
};
await import(W + 'worker.js');
