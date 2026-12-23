// probe.mjs CKDIR K N ADDR[,ADDR..] : restore checkpoint K, step N frames, print the dwords at ADDRs after each frame when they change
import fs from 'fs'; import zlib from 'zlib';
import * as R from './js/x86rt.mjs';
import * as G from './js/mhc.gen.mjs';
import { createCore } from './core.mjs';
const [,, D, K0, N0, AS] = process.argv, K = +K0, SNAP = process.env.SNAP || process.env.HOME + '/tmp/claude/mhc-agent/s/boot';
const rows = JSON.parse(fs.readFileSync(new URL('../golden/rows.json', import.meta.url))).rows;
const core = createCore(R, G, rows); core.loadBase(JSON.parse(fs.readFileSync(SNAP + '.json')), fs.readFileSync(SNAP + '.bin'));
if (K > 0) { const ck = JSON.parse(fs.readFileSync(D + '/ck.json')).list.find(c => c.k === K); core.restore(ck.st, zlib.inflateRawSync(fs.readFileSync(D + '/ck/ck_' + K + '.bin'))); }
const A = AS.split(',').map(x => parseInt(x, 16)); let prev = '';
for (let i = 0; i < +N0; i++) { core.step(); const s = A.map(a => (R.m8[a] | R.m8[a+1] << 8 | R.m8[a+2] << 16 | R.m8[a+3] << 24 >>> 0).toString(16)).join(' '); if (s !== prev) console.log('after frame', core.k - 1, s); prev = s; }
