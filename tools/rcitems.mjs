// node tools/rcitems.mjs RCWEB OUT.json SEG K0 K1 : polygon items the original queues for the rasterizers, from the recompile (offline oracle).
// RCWEB = a copy of re/oracle/recompile/ (mhc.gen.mjs is patched in place: a hook at the entries of 0x40660 textured and 0x3fd50 flat polygons).
// Writes, per frame K0..K1, the list [kind, light index, [x,y,uz,vz,iz]...] in call order.
import fs from 'fs';
const [dir, out, SEG, K0, K1] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5], +process.argv[6]];
let src = fs.readFileSync(dir + '/mhc.gen.mjs', 'utf8');
if (!src.includes('__MHCH')) {
  src = src.replace('function f_40660(pc0){', 'function f_40660(pc0){if(!pc0&&globalThis.__MHCH)__MHCH(1,$eax);')
           .replace('function f_3fd50(pc0){', 'function f_3fd50(pc0){if(!pc0&&globalThis.__MHCH)__MHCH(0,$eax);');
  fs.writeFileSync(dir + '/mhc.gen.mjs', src);
}
const R = await import(dir + '/x86rt.mjs'), DV = R.dv;
let cur = []; const frames = {};
globalThis.__MHCH = (kind, it) => {
  const n = DV.getInt32(it + 0xc, true), va = DV.getInt32(it + 0x10, true), vs = [];
  for (let i = 0; i < n; i++) { const a = DV.getInt32(va + 4 * i, true); vs.push([0x18, 0x1c, 0x40, 0x44, 0x50].map(o => DV.getFloat32(a + o, true))); }
  cur.push([kind, DV.getInt32(it + 0x58, true), DV.getUint8(it + 0x30), vs]);
};
globalThis.fetch = async u => new Response(fs.readFileSync(dir + '/' + u));
globalThis.onmessage = null;
globalThis.postMessage = m => {
  if (m.ready) onmessage({ data: { seg: SEG } });
  else if (m.f) { if (m.k >= K0 && m.k <= K1) frames[m.k] = cur; cur = []; if (m.k >= K1) { fs.writeFileSync(out, JSON.stringify(frames)); process.exit(0); } }
  else if (m.done !== undefined) { fs.writeFileSync(out, JSON.stringify(frames)); process.exit(0); }
};
await import(dir + '/worker.js');
