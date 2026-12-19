// worker.js - computes frames with the static recompile of CANDYD.EXE (mhc.gen.mjs). Frames are exact on the fixed 25 fps schedule stepped from the boot snapshot,
// so the page asks for whole segments: {seg: s} = frames s*CK .. s*CK+CK-1, computed from checkpoint s*CK (guest pages that differ from snap.bin, rebuilt from
// the deltas d/d_<k>.bin of mkdelta.mjs, + JS state from ck.json), or straight on if this worker just finished segment s-1. Several workers run in parallel on consecutive segments (rc.js).
import * as R from './x86rt.mjs';
import * as G from './mhc.gen.mjs';
import { createCore } from './core.mjs';
const jget = async u => (await fetch(u)).json(), zget = async u => new Uint8Array(await new Response((await fetch(u)).body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
const [ROWS, CKJ, snapJ, snapBin] = await Promise.all([jget('rows.json'), jget('ck.json'), jget('snap.json'), zget('snap.bin.z')]);
const N = CKJ.n, CK = CKJ.ck, core = createCore(R, G, ROWS.rows);
core.loadBase(snapJ, snapBin);
const cks = new Map(CKJ.list.map(c => [c.k, c]));
// page map of the last checkpoint rebuilt from the deltas (have = its frame); going back resets it, going forward applies only the new deltas
let pages = new Map(), have = 0;
const ckmem = async k0 => {
  if (have > k0) { pages = new Map(); have = 0; }
  for (let k = have + CK; k <= k0; k += CK) {
    const b = await zget('d/d_' + k + '.bin'), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint32(0, true), nr = dv.getUint32(4, true);
    for (let i = 0; i < nr; i++) pages.delete(dv.getUint32(8 + (n + i) * 4, true));
    for (let i = 0, o = 8 + (n + nr) * 4; i < n; i++, o += 4096) pages.set(dv.getUint32(8 + i * 4, true), b.subarray(o, o + 4096));
    have = k; }
  const raw = new Uint8Array(4 + pages.size * 4100), dv = new DataView(raw.buffer); dv.setUint32(0, pages.size, true); let i = 0;
  for (const [p, d] of pages) { dv.setUint32(4 + i * 4, p, true); raw.set(d, 4 + pages.size * 4 + i * 4096); i++; }
  return raw;
};
let want = -1, wake = null;
core.setHook(k => { const out = new Uint8Array(512 * 256 * 4); core.readSurf(out); postMessage({ k, f: out }, [out.buffer]); });
onmessage = e => { want = e.data.seg; if (wake) { wake(); wake = null; } };
postMessage({ ready: true, n: N, ck: CK });
for (;;) {
  if (want < 0) { await new Promise(r => (wake = r)); continue; }
  const s = want, k0 = s * CK, k1 = Math.min(N, k0 + CK);
  if (core.k !== k0) { const c = cks.get(k0); core.restore(c.st, k0 === 0 ? null : await ckmem(k0)); }
  while (core.k < k1 && want === s) { core.step(); await new Promise(r => setTimeout(r, 0)); }   // yield: a new request may cancel this segment
  if (want === s) { want = -1; postMessage({ done: s }); }
}
