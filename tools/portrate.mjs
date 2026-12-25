// node tools/portrate.mjs FPS REF [part ..] : the port (parts 1..14, default all, set up as in the player) against the recompile, every picture, at FPS pictures a second.
// REF/hash.txt = re/rc/ratehash.mjs output at that rate; at 25 fps REF may also be tools/rcframes.mjs output (k<k>.bgrx.z). Prints exact pictures and ms per picture (render only).
// Part 2 never clears its target, so its pictures are chained; its first one starts from the last picture of part 1 (drawn here), as in the original.
// SEEK=n: part 2 as after a seek instead (every n-th picture, one warm-up picture on black). EVERY=n: only every n-th picture (timing runs).
import fs from 'fs'; import zlib from 'zlib'; import os from 'os'; import { surfHash } from './surfhash.mjs'; import { portParts } from './portparts.mjs';
const [,, FPS, REF, ...which] = process.argv, { table, render } = await portParts(+FPS), H = `${REF}/hash.txt`, EV = +(process.env.EVERY || 1), SEEK = +(process.env.SEEK || 0);
const ref = fs.existsSync(H) ? new Map(fs.readFileSync(H, 'utf8').trim().split('\n').map(l => { const [j, h] = l.split(' '); return [+j, h]; })) : null;
const want = k => ref ? ref.get(k) : surfHash(new Uint32Array(new Uint8Array(zlib.inflateSync(fs.readFileSync(`${REF}/k${String(k).padStart(5, '0')}.bgrx.z`))).buffer));
const surf = new Uint32Array(512 * 256); let all = 0, ok = 0;
for (const n of (which.length ? which.map(Number) : table.map((_, i) => i + 1))) {
  const { K0, K1 } = table[n - 1], bad = []; let ms = 0, worst = 0, cnt = 0;
  if (n === 2) render[0](K0 - 1, surf);
  for (let k = K0; k <= K1; k += n === 2 && !SEEK ? 1 : SEEK || EV) {
    if (n === 2 && SEEK) { surf.fill(0); render[1](k - 1, surf); }
    const t0 = performance.now(); render[n - 1](k, surf); const dt = performance.now() - t0; ms += dt; worst = Math.max(worst, dt); cnt++;
    if (surfHash(surf) !== want(k)) bad.push(k);
  }
  all += cnt; ok += cnt - bad.length;
  console.log(`part ${n} pictures ${K0}-${K1}: ${cnt - bad.length}/${cnt} exact; ${(ms / cnt).toFixed(1)} ms mean, ${worst.toFixed(1)} worst${bad.length ? '; differing: ' + bad.slice(0, 30).join(' ') + (bad.length > 30 ? ' ...' : '') : ''}`);
}
console.log(`${FPS} fps: ${ok}/${all} exact; load average ${os.loadavg().map(x => x.toFixed(1)).join(' ')}`);
