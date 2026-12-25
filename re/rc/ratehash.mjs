// ratehash.mjs W OUT FPS : one chained pass of the recompile in directory W (loop-schedule copy, as loopstates.mjs) from the boot snapshot to the end of the demo at FPS pictures a second.
// OUT/hash.txt gets one line per picture, "j hash" (picture j is drawn at t = j/FPS; hash = sha1 of the 512x256 BGR0 pixels, surfhash.mjs). OUT/st<j>.json + .mem.z = the machine before
// the first picture of every part, so that single pictures can be drawn again. The references of tools/portrate.mjs.
// ratehash.mjs W OUT FPS J0 J1 DIR : draw pictures J0..J1 again (from the nearest saved state) and write them to DIR/j<j>.bgrx.
import fs from 'fs'; import zlib from 'zlib'; import { surfHash } from '../../tools/surfhash.mjs';
import { createCore } from './core.mjs'; import { partFrames } from '../../web/schedule.js';
const [,, W, OUT, FPS, J0, J1, DIR] = process.argv, FT = 1 / +FPS;
const R = await import(W + '/x86rt.mjs'), G = await import(W + '/mhc.gen.mjs');
const rows = JSON.parse(fs.readFileSync(W + '/rows.json')).rows, core = createCore(R, G, rows, FT);
core.loadBase(JSON.parse(fs.readFileSync(W + '/snap.json')), zlib.inflateRawSync(fs.readFileSync(W + '/snap.bin.z')));
const parts = partFrames(rows, JSON.parse(fs.readFileSync(new URL('../../web/assets/parts.json', import.meta.url))).parts, FT), starts = new Set(parts.map(p => p.K0));
const fr = Buffer.alloc(512 * 256 * 4), t0 = Date.now(), end = parts.at(-1).K1; let j = 0;
const draw = () => { try { core.step(); } catch (e) { if (e.message !== 'main loop returned') throw e; return false; } core.readSurf(fr); return true; };
if (J0 === undefined) {
  fs.mkdirSync(OUT, { recursive: true }); const out = fs.openSync(OUT + '/hash.txt', 'w');
  for (; j <= end + 5; j++) {
    if (starts.has(j)) { const lim = Math.max(0x6000000, ((R.DSL.v >>> 0) + 4096) & ~4095);
      fs.writeFileSync(`${OUT}/st${j}.mem.z`, zlib.deflateSync(Buffer.from(R.m8.buffer, R.m8.byteOffset, lim), { level: 1 })); fs.writeFileSync(`${OUT}/st${j}.json`, JSON.stringify(core.getState()));
      console.log('part', parts.findIndex(p => p.K0 === j) + 1, 'from picture', j, Date.now() - t0, 'ms'); }
    if (!draw()) break; fs.writeSync(out, `${j} ${surfHash(new Uint32Array(fr.buffer, fr.byteOffset, 131072))}\n`);
  }
  console.log('done:', j, 'pictures', Date.now() - t0, 'ms');
} else {
  fs.mkdirSync(DIR, { recursive: true }); j = Math.max(...[...starts].filter(s => s <= +J0));
  R.m8.set(zlib.inflateSync(fs.readFileSync(`${OUT}/st${j}.mem.z`))); core.setState({ ...JSON.parse(fs.readFileSync(`${OUT}/st${j}.json`)), k: j });
  for (; j <= +J1; j++) if (draw() && j >= +J0) fs.writeFileSync(`${DIR}/j${j}.bgrx`, fr);
}
