// stepcmp.mjs W RCLOOP RATE : which pictures depend on how many frames are drawn? One chained pass of the recompile in directory W (as loopstates.mjs) that draws RATE frames per 25 fps
// frame (2 = 50 fps, 0.5 = 12.5 fps), compared with the 25 fps frames RCLOOP/k<k>.bgrx.z at the common times. A part whose pictures are a function of time gives 0 differing frames.
import fs from 'fs'; import zlib from 'zlib';
const [,, W, REF, RATE] = process.argv, D = 1 / +RATE;
const R = await import(W + '/x86rt.mjs'), G = await import(W + '/mhc.gen.mjs'), { createCore } = await import(W + '/core.mjs');
const core = createCore(R, G, JSON.parse(fs.readFileSync(W + '/rows.json')).rows);
core.loadBase(JSON.parse(fs.readFileSync(W + '/snap.json')), zlib.inflateRawSync(fs.readFileSync(W + '/snap.bin.z')));
const parts = JSON.parse(fs.readFileSync(new URL('../../web/assets/parts.json', import.meta.url))).parts, N = JSON.parse(fs.readFileSync(W + '/ck.json')).n;
const fr = Buffer.alloc(512 * 256 * 4), t0 = Date.now(); let P = 0, cmp = 0, bad = 0, first = [], maxpx = 0;
const flush = () => { console.log(`part ${P + 1} (frames ${parts[P].K0}-${parts[P].K1}): compared ${cmp}, differing ${bad}${bad ? `, first ${first}, up to ${maxpx} px` : ''}  ${Date.now() - t0} ms`); cmp = bad = maxpx = 0; first = []; };
for (let k = 0; k < Math.min(N, +(process.env.K1 || N)); k += D) {   // K1=n: stop there
  core.setState({ ...core.getState(), k }); try { core.step(); } catch (e) { if (e.message !== 'main loop returned') throw e; break; }   // the core draws frame k at t = k*0.04; k may be a multiple of 1/2
  if (k % 1) continue;
  while (P < 13 && k >= parts[P + 1].K0) { flush(); P++; }
  core.readSurf(fr); cmp++; const g = zlib.inflateSync(fs.readFileSync(`${REF}/k${String(k).padStart(5, '0')}.bgrx.z`));
  if (!fr.equals(g)) { let n = 0; for (let i = 0; i < g.length; i += 4) if (fr[i] !== g[i] || fr[i + 1] !== g[i + 1] || fr[i + 2] !== g[i + 2]) n++; if (n) { bad++; if (first.length < 6) first.push(`${k}:${n}px`); maxpx = Math.max(maxpx, n); } }
}
flush();
