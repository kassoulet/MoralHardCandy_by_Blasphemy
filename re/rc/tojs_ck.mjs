// tojs_ck.mjs CKDIR K OUTPREFIX : state of the recompile before frame K (restored from CKDIR's checkpoint K, see chk.mjs CKSAVE / mkck.mjs) -> OUT.json
// (regs, x87 registers as 80-bit, CW, fed rows, surface) + OUT.mem (zlib of guest memory 0..limit) for re/gold.py CKJS=OUT: a Unicorn golden segment can then
// start at K without replaying frames 0..K-1 under Unicorn (parallel golden capture). Valid only if the recompile is exact up to K (checked afterwards by
// comparing with the sequential golden's own checkpoints, gold.py CKOUT).
import fs from 'fs'; import zlib from 'zlib';
import * as R from './js/x86rt.mjs';
import * as G from './js/mhc.gen.mjs';
import { createCore } from './core.mjs';
const [,, D, K0, OUT] = process.argv, K = +K0, SNAP = process.env.SNAP || process.env.HOME + '/tmp/claude/mhc-agent/s/boot';
const rows = JSON.parse(fs.readFileSync(new URL('../golden/rows.json', import.meta.url))).rows;
const core = createCore(R, G, rows); core.loadBase(JSON.parse(fs.readFileSync(SNAP + '.json')), fs.readFileSync(SNAP + '.bin'));
const ck = JSON.parse(fs.readFileSync(D + '/ck.json')).list.find(c => c.k === K); core.restore(ck.st, zlib.inflateRawSync(fs.readFileSync(D + '/ck/ck_' + K + '.bin')));
const st = core.getState(), lim = Math.max(0x6000000, ((R.DSL.v >>> 0) + 4096) & ~4095);
const top = R.S.sp & 7, fp = [];   // physical x87 register p holds ST((p - top) & 7)
const SC = 0x5fffff0; const save = Buffer.from(R.m8.subarray(SC, SC + 16));
for (let p = 0; p < 8; p++) { const i = (p - top) & 7, j = R.S.sp + i; if (j < 8 || i >= 8 - (R.S.sp - 0)) { fp.push(null); continue; } R.S.sp = j; R.wrf80(SC, R.f[j]); R.S.sp = st.sp; fp.push([R.dv.getBigUint64(SC, true).toString(), R.dv.getUint16(SC + 8, true)]); }
R.m8.set(save, SC);
fs.writeFileSync(OUT + '.json', JSON.stringify({ k: K, regs: st.regs, cw: R.C.cw, sp: R.S.sp, top, fp, fed: st.fed, surf: st.surf, lim }));
fs.writeFileSync(OUT + '.mem', zlib.deflateSync(Buffer.from(R.m8.subarray(0, lim)), { level: 1 }));
console.log('state before frame', K, 'sp', R.S.sp, 'cw', R.C.cw.toString(16), 'fed', st.fed, 'lim', lim.toString(16));
