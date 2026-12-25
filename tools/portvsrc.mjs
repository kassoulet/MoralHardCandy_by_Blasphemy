// node tools/portvsrc.mjs RCDIR PART K0 K1 : readable port frames vs the recompile's frames (tools/rcframes.mjs output), frame k at t = k*0.04 (gold.py schedule).
// PART = te2rb (part 2: chained, each frame starts from the previous port frame; the first one from the recompile's frame K0-1) | part0 | part3 (frames 1401-1880) | part4 (1881-2308) | part5 (2310-2824) | part6 (2825-3104) | part7 (3105-3704) | part10 (4145-4623) | part11 (4625-4784) | part12 (4785-5304) | part13 (5305-5624) | part14 (5625-6368)
// COLD=n (te2rb): every frame is rendered after a seek, i.e. from a black surface with n warm-up frames first (what the player does after a seek)
import fs from 'fs'; import zlib from 'zlib';
import { setRate } from '../web/grid.js'; setRate(25);   // the reference frames are drawn 25 a second
const [dir, part, K0, K1] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]];
// SHIFT=n: frame k of the port is compared with frame k+n of RCDIR (parts that the player draws at loop-free frame K - shift, web/assets/parts.json)
const SHIFT = +(process.env.SHIFT || 0), rc = k => new Uint32Array(new Uint8Array(zlib.inflateSync(fs.readFileSync(`${dir}/k${String(k + SHIFT).padStart(5, '0')}.bgrx.z`))).buffer);
const surf = new Uint32Array(512 * 256); let render;
// SCHED=i: run the part on the schedule of web/assets/parts.json entry i + web/assets/rows.json (the loop schedule; frames K0..K1 of RCDIR = a loop-schedule recompile run)
const sched = process.env.SCHED ? (await import('../web/schedule.js')).partSchedule(JSON.parse(fs.readFileSync('web/assets/rows.json')).rows, JSON.parse(fs.readFileSync('web/assets/parts.json')).parts, +process.env.SCHED) : undefined;
if (part === 'te2rb') {
  const { Te2rb } = await import('../web/te2rb.js'), { parseFx, compose, state } = await import('../web/te2rbfx.js');
  const T = new Te2rb(JSON.parse(fs.readFileSync('web/assets/te2rb.json')), fs.readFileSync('web/assets/te2rb_tex.bin'));
  const fx = parseFx(new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/te2rb_fx.bin'))));
  if (sched) (await import('../web/te2rbfx.js')).useSchedule(sched);
  const slack = +(process.env.SLACK ?? 0);
  surf.set(rc(K0 - 1)); render = t => { T.render(t, surf); compose(surf, t, fx, state(t, slack)); };
} else if (part === 'part0') {
  const { renderPart0, loadPart0 } = await import('../web/part0.js');
  globalThis.fetch = async u => new Response(fs.readFileSync('web/' + u));
  const A = await loadPart0('assets/part0.bin'), out = new Uint8ClampedArray(512 * 256 * 4);
  render = t => { renderPart0(out, t, A); for (let i = 0; i < 512 * 256; i++) surf[i] = out[4 * i] << 16 | out[4 * i + 1] << 8 | out[4 * i + 2]; };
}
else if (part === 'part3') {
  const { Part3, parseFx } = await import('../web/part3.js');
  const P = new Part3(JSON.parse(fs.readFileSync('web/assets/part3.json')), parseFx(new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part3_fx.bin')))), sched);
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part4') {
  const { Part4 } = await import('../web/part4.js');
  const P = new Part4(JSON.parse(fs.readFileSync('web/assets/part4.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part4_bg.bin'))));
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part5') {
  const { Part5 } = await import('../web/part5.js');
  const P = new Part5(JSON.parse(fs.readFileSync('web/assets/part5.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part5_fx.bin'))), sched);
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part6') {
  const { Part6 } = await import('../web/part6.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const P = new Part6(JSON.parse(fs.readFileSync('web/assets/part6.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part6_fx.bin'))));
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part7') {
  const { Part7 } = await import('../web/part7.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const P = new Part7(JSON.parse(fs.readFileSync('web/assets/part7.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part7_bg.bin'))));
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part8') {
  const { Part8 } = await import('../web/part8.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const P = new Part8(JSON.parse(fs.readFileSync('web/assets/part8.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part8_fx.bin'))), sched);
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part11') {
  const { Part11 } = await import('../web/part11.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const P = new Part11(JSON.parse(fs.readFileSync('web/assets/part11.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part11_fx.bin'))), sched, JSON.parse(fs.readFileSync('web/assets/part11_bluedot.json')));
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part12') {
  const { Part12 } = await import('../web/part12.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const P = new Part12(JSON.parse(fs.readFileSync('web/assets/part12.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part12_fx.bin'))));
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part13') {
  const { Part13 } = await import('../web/part13.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const P = new Part13(JSON.parse(fs.readFileSync('web/assets/part13.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part13_fx.bin'))), sched);
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part14') {
  const { Part14 } = await import('../web/part14.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const P = new Part14(JSON.parse(fs.readFileSync('web/assets/part14.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part14_fx.bin'))), sched);
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part10') {
  const { Part10 } = await import('../web/part10.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const bin = new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part10_tex.bin')));
  const P = new Part10(JSON.parse(fs.readFileSync('web/assets/part10.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part10_fx.bin'))),
    { list: JSON.parse(fs.readFileSync('web/assets/part10_tex.json')), bin: new Uint32Array(bin.buffer, bin.byteOffset, bin.length >> 2) }, sched, new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part10_cirkel.bin'))), JSON.parse(fs.readFileSync('web/assets/part10_sprites.json')));
  render = t => P.render(Math.round(t / 0.04), surf);
}
else if (part === 'part9') {
  const { Part9 } = await import('../web/part9.js');
  globalThis.atob ??= s => Buffer.from(s, 'base64').toString('latin1');
  const P = new Part9(JSON.parse(fs.readFileSync('web/assets/part9.json')), new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part9_fx.bin'))), sched);
  render = t => P.render(Math.round(t / 0.04), surf);
}
let exact = 0, ms = 0; const bad = [];
for (let k = K0; k <= K1; k++) {
  const t = k * 0.04;
  if (process.env.COLD) { surf.fill(0); for (let j = +process.env.COLD; j > 0; j--) render((k - j) * 0.04); }
  const t0 = performance.now(); render(t); ms += performance.now() - t0;
  if (process.env.DUMP) fs.writeFileSync(`${process.env.DUMP}/port${k}.bgrx`, new Uint8Array(surf.buffer));   // DUMP=DIR: also write the port's frame (raw 512x256 BGRX)
  const g = rc(k); let n = 0; for (let i = 0; i < g.length; i++) if (((g[i] ^ surf[i]) & 0xffffff) !== 0) n++;
  if (n) bad.push(`${k}:${n}`); else exact++;
}
console.log(`${part} frames ${K0}-${K1}: ${exact}/${K1 - K0 + 1} exact vs the recompile; ${(ms / (K1 - K0 + 1)).toFixed(1)} ms/frame`);
if (bad.length) console.log('differing (frame:pixels):', (process.env.ALL ? bad : bad.slice(0, 40)).join(' '), bad.length > 40 && !process.env.ALL ? '...' : '');
