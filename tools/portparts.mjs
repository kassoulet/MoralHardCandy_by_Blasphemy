// The 14 parts of the port as web/main.js sets them up (loop schedule), for node tools: parts(FPS) -> {table, render: [(k, surf) => .., ..]}; surf = Uint32Array 512x256.
import fs from 'fs'; import zlib from 'zlib';
import { setRate, FT } from '../web/grid.js'; import { partSchedule, partFrames } from '../web/schedule.js';
const A = new URL('../web/assets/', import.meta.url).pathname;
const json = n => JSON.parse(fs.readFileSync(A + n + '.json')), bin = n => { const b = new Uint8Array(zlib.inflateSync(fs.readFileSync(A + n + '.bin'))); return b.byteOffset % 4 ? b.slice() : b; };
export async function portParts(fps) {
  if (setRate(fps) !== fps) throw new Error('rate ' + fps + ' is not in web/grid.js RATES');
  const rows = json('rows').rows, table = partFrames(rows, json('parts').parts, FT), sch = i => partSchedule(rows, table, i), render = [];
  globalThis.fetch = async u => new Response(fs.readFileSync(u));
  const { renderPart0, loadPart0 } = await import('../web/part0.js'), A0 = await loadPart0(A + 'part0.bin'), out = new Uint8ClampedArray(512 * 256 * 4);
  render.push((k, s) => { renderPart0(out, k * FT, A0); for (let i = 0; i < s.length; i++) s[i] = out[4 * i] << 16 | out[4 * i + 1] << 8 | out[4 * i + 2]; });
  const { Te2rb } = await import('../web/te2rb.js'), fx = await import('../web/te2rbfx.js'), T = new Te2rb(json('te2rb'), fs.readFileSync(A + 'te2rb_tex.bin')), F = fx.parseFx(bin('te2rb_fx'));
  fx.useSchedule(sch(1)); render.push((k, s) => { T.render(k * FT, s); fx.compose(s, k * FT, F, fx.state(k * FT, 0)); });
  for (let n = 3; n <= 14; n++) {
    const m = await import(`../web/part${n}.js`), P = m['Part' + n], d = json('part' + n), s = sch(n - 1); let p;
    if (n === 3) p = new P(d, m.parseFx(bin('part3_fx')), s);
    else if (n === 10) { const b = bin('part10_tex'); p = new P(d, bin('part10_fx'), { list: json('part10_tex'), bin: new Uint32Array(b.buffer, b.byteOffset, b.length >> 2) }, s, bin('part10_cirkel'), json('part10_sprites')); }
    else if (n === 11) p = new P(d, bin('part11_fx'), s, json('part11_bluedot'));
    else p = new P(d, bin(`part${n}_${n === 4 || n === 7 ? "bg" : "fx"}`), s);
    render.push((k, surf) => p.render(k, surf));
  }
  return { table, render };
}
