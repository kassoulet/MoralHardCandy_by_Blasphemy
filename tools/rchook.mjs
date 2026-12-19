// node tools/rchook.mjs RCWEB K0 K1 HOOKS.mjs OUT.json : run the recompile (offline oracle, a copy of re/oracle/recompile/) for frames K0..K1
// with entry/exit hooks on generated functions, to read the original's intermediate values. HOOKS.mjs exports {fns: [addr...], enter(addr, R, regs) -> ctx, leave(addr, R, ctx) -> record}.
// Records are collected per frame and written to OUT.json.
import fs from 'fs';
const [dir, K0, K1, HK, out] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5], process.argv[6]];
let seg = Math.floor(K0 / 100);
const H = await import(new URL(HK, 'file://' + process.cwd() + '/').href);
let src = fs.readFileSync(dir + '/mhc.gen.orig.mjs', 'utf8');
for (const a of H.fns) {
  const n = 'f_' + a.toString(16);
  if (!src.includes(`function ${n}(pc0){`)) throw new Error('no ' + n);
  src = src.replace(`function ${n}(pc0){`, `function ${n}(pc0){if(pc0)return ${n}__o(pc0);const c_=globalThis.__HE(${a},{eax:$eax,ecx:$ecx,edx:$edx,ebx:$ebx,esp:$esp,ebp:$ebp,esi:$esi,edi:$edi});const r_=${n}__o(0);globalThis.__HL(${a},c_);return r_;}\nfunction ${n}__o(pc0){`);
}
fs.writeFileSync(dir + '/mhc.gen.mjs', src);
const R = await import(dir + '/x86rt.mjs');
let cur = []; const frames = {};
globalThis.__HE = (a, regs) => H.enter(a, R, regs);
globalThis.__HL = (a, c) => { const r = H.leave(a, R, c); if (r !== undefined) cur.push(r); };
globalThis.fetch = async u => new Response(fs.readFileSync(dir + '/' + u));
globalThis.onmessage = null;
const done = () => { fs.writeFileSync(out, JSON.stringify(frames)); process.exit(0); };
globalThis.postMessage = m => {
  if (m.ready) onmessage({ data: { seg } });
  else if (m.f) { if (m.k >= K0 && m.k <= K1) frames[m.k] = cur; cur = []; if (m.k >= K1) done(); }
  else if (m.done !== undefined) onmessage({ data: { seg: ++seg } });
};
await import(dir + '/worker.js');
