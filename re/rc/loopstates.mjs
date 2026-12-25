// loopstates.mjs W RCLOOP OUT [CK] : one chained pass of the recompile in directory W (a copy of re/oracle/recompile with the loop-schedule rows.json, see tools/rcframes.mjs)
// from the boot snapshot to the end of the demo. Before every CK-th frame (default 100) it writes the machine state as OUT/st<k>.json + .mem (the format of tojs_ck.mjs, read
// by re/gold.py CKJS=), and it compares every frame with RCLOOP/k<k>.bgrx.z (tools/rcframes.mjs output). Used by re/goldloop.py.
import fs from 'fs'; import zlib from 'zlib';
const [,, W, REF, OUT, CK0] = process.argv, CK = +(CK0 || 100);
const R = await import(W + '/x86rt.mjs'), G = await import(W + '/mhc.gen.mjs'), { createCore } = await import(W + '/core.mjs');
const core = createCore(R, G, JSON.parse(fs.readFileSync(W + '/rows.json')).rows);
core.loadBase(JSON.parse(fs.readFileSync(W + '/snap.json')), zlib.inflateRawSync(fs.readFileSync(W + '/snap.bin.z')));
fs.mkdirSync(OUT, { recursive: true });
const N = JSON.parse(fs.readFileSync(W + '/ck.json')).n, fr = Buffer.alloc(512 * 256 * 4); let bad = 0, cmp = 0;
core.setHook(k => { const f = `${REF}/k${String(k).padStart(5, '0')}.bgrx.z`; core.readSurf(fr); cmp++; if (!fr.equals(zlib.inflateSync(fs.readFileSync(f)))) bad++; });
const save = () => {
  const st = core.getState(), lim = Math.max(0x6000000, ((R.DSL.v >>> 0) + 4096) & ~4095);
  fs.writeFileSync(`${OUT}/st${core.k}.mem`, zlib.deflateSync(Buffer.from(R.m8.buffer, R.m8.byteOffset, lim), { level: 1 }));
  fs.writeFileSync(`${OUT}/st${core.k}.json`, JSON.stringify({ k: core.k, regs: st.regs, cw: R.C.cw, sp: R.S.sp, top: R.S.sp & 7, fed: st.fed, surf: st.surf, lim }));
};
const t0 = Date.now();
while (core.k < N) { if (core.k % CK === 0) { save(); console.log('state', core.k, 'compared', cmp, 'differing', bad, Date.now() - t0, 'ms'); } core.step(); }
save(); console.log('done', core.k, 'compared', cmp, 'differing', bad);
