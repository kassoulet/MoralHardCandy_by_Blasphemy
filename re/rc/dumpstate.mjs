// dumpstate.mjs CKDIR K N OUT : restore checkpoint K of CKDIR, step N frames, write guest memory 0..0x6000000 to OUT.mem and regs/x87 state to OUT.json
// (compare with a gold.py CKOUT checkpoint, taken after frame K+N-1, with re/rc/cmpstate.py)
import fs from 'fs'; import zlib from 'zlib';
import * as R from './js/x86rt.mjs';
import * as G from './js/mhc.gen.mjs';
import { createCore } from './core.mjs';
const [,, D, K0, N0, OUT] = process.argv, K = +K0, SNAP = process.env.SNAP || process.env.HOME + '/tmp/claude/mhc-agent/s/boot';
const rows = JSON.parse(fs.readFileSync(new URL('../golden/rows.json', import.meta.url))).rows;
const core = createCore(R, G, rows); core.loadBase(JSON.parse(fs.readFileSync(SNAP + '.json')), fs.readFileSync(SNAP + '.bin'));
if (K > 0) { const ck = JSON.parse(fs.readFileSync(D + '/ck.json')).list.find(c => c.k === K); core.restore(ck.st, zlib.inflateRawSync(fs.readFileSync(D + '/ck/ck_' + K + '.bin'))); }
for (let i = 0; i < +N0; i++) core.step();
fs.writeFileSync(OUT + '.mem', R.m8.subarray(0, 0x6000000)); fs.writeFileSync(OUT + '.json', JSON.stringify(core.getState()));
console.log('state after frame', core.k - 1);
