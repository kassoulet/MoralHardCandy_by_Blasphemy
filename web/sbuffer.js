// Part 10's render context (class 0x3c0a0): an S-buffer. Each row holds a list of spans sorted by x, without overlaps; a new polygon is cut
// into one span per row and each span is inserted against the row's spans by depth (1/z linear in x), so that only the visible pieces stay.
// The lists are then drawn by part10.js drawSpans (0x3d520) and lightVolumes (0x3e6f0).
//   insertPolygon 0x3c2d0  edge walk + plane gradients of u/z, v/z, 1/z, one span per covered row, insertSpan for each
//   insertSpan    0x3c6c8..0x3d51f  the S-buffer insertion (the 11 allocation sites of the original are the split cases below)
// Span: {x0, x1 (exclusive), uz, vz, iz (u/z, v/z, 1/z at x0), duz, dvz, diz (per pixel), mat}.
// x87 model: the whole routine runs at control word 0x0b3f (64-bit mantissa, rounding UP), except the determinant and its reciprocal,
// computed before the fldcw at the demo's CW 0x127f (53 bits, nearest: plain doubles). Extended values are fpu64.js pairs (every operation
// rounded up to 64 bits, float32/float64 stores rounded up); sums of a float32 and an exact product are rounded up exactly (addUp); fistp = ceil.
// (Plain doubles instead of the pairs leave 20 of 479 frames with a few spans 1 ulp off.)
import { ext, add as xadd, sub as xsub, mul as xmul, div as xdiv, toF32, toF64, roundInt } from './fpu64.js';
const UP = 2, X = v => (typeof v === 'number' ? ext(v) : v);
const add = (a, b) => xadd(X(a), X(b), UP), sub = (a, b) => xsub(X(a), X(b), UP), mul = (a, b) => xmul(X(a), X(b), UP), div = (a, b) => xdiv(X(a), X(b), UP);
const f32up = v => toF32(X(v), UP), f64up = v => toF64(X(v), UP);
const less = (a, b) => (a.h - b.h) + (a.l - b.l) < 0;   // compare two extended values (both on the 64-bit grid: the difference's sign is exact enough)

const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
const nextUp = r => { F32[0] = r; if (r === 0) { U32[0] = 1; return F32[0]; } U32[0] += r < 0 ? -1 : 1; return F32[0]; };
// float32(a + b) rounded toward +infinity, exactly (TwoSum: s + err is the exact sum)
function addUp(a, b) {
  const s = a + b, bb = s - a, err = (a - (s - bb)) + (b - bb);
  const r = Math.fround(s);
  if (r > s) return r;
  if (r < s) return nextUp(r);
  return err > 0 ? nextUp(r) : r;
}
const ceilI = x => Math.ceil(x) | 0;

// the span's values at pixel x (x - s.x0 is an int, its product by a float32 is exact)
const at = (s, x) => { const d = x - s.x0; return { uz: addUp(s.duz * d, s.uz), vz: addUp(s.dvz * d, s.vz), iz: addUp(s.diz * d, s.iz) }; };
// move the span's start to x
function advance(s, x) { const a = at(s, x); s.x0 = x; s.uz = a.uz; s.vz = a.vz; s.iz = a.iz; }
// a new span: s's pixels x0..x1 (values computed from s at x0)
const part = (s, x0, x1) => ({ x0, x1, ...at(s, x0), duz: s.duz, dvz: s.dvz, diz: s.diz, mat: s.mat });

// which span is in front (larger 1/z) at both ends of the overlap [s, e) of n and c; the end value of c is stored to float32 before its compare
function compare(n, c, s, e) {
  const ns = add((s - n.x0) * n.diz, n.iz), ne = add((e - n.x0) * n.diz, n.iz);
  const cs = add((s - c.x0) * c.diz, c.iz), ce = f32up(add((e - c.x0) * c.diz, c.iz));
  return { frontS: less(cs, ns), frontE: less(ext(ce), ne) };
}
// x where the 1/z lines of n and c meet, truncated (0x4414c: frndint with RC = toward zero)
const crossing = (n, c) => roundInt(div(sub(sub(c.iz, c.x0 * c.diz), sub(n.iz, n.x0 * n.diz)), sub(n.diz, c.diz)), 3);

// Insert span n into row (an array sorted by x). Cases are named by L = n starts left of c, R = n ends right of c, and which span is in
// front (larger 1/z) at both ends of their overlap [s, e); when the front one changes inside the overlap, they are split at the crossing.
export function insertSpan(row, n) {
  let i = 0;
  if (row.length === 0) { row.push(n); return; }
  while (row[i].x1 < n.x0) { if (i + 1 >= row.length) { row.push(n); return; } i++; }
  for (;;) {
    const c = row[i];
    let next = i + 1, pos = i + 1;          // the saved next span and the insertion point at the end of the list (the original's [esp+0xe8], [esp+0xf4])
    if (n.x1 <= c.x0) { row.splice(i, 0, n); return; }
    const L = n.x0 < c.x0, R = n.x1 > c.x1;
    const s = Math.max(n.x0, c.x0), e = Math.min(n.x1, c.x1);
    const before = () => { row.splice(i, 0, n); next++; pos++; };           // n inserted before c
    const after = (...ss) => { row.splice(i + 1, 0, ...ss); next += ss.length; };
    const remove = () => { row.splice(i, 1); next--; pos = i; };
    if (s === e) {
      if (c.x1 === c.x0) remove();             // an empty span left by an earlier split: dropped
      else if (!R) { before(); return; }
    } else {
      // 1/z of both at the overlap ends (extended precision; the end value of c is stored to float32 before the compare)
      const { frontS, frontE } = compare(n, c, s, e);
      if (frontS !== frontE) {
        // crossing: x where the two 1/z lines meet, truncated (0x4414c), clamped to the overlap
        const xi = crossing(n, c);
        const split = Math.max(s, xi) < e ? Math.max(s, xi) : e;
        if (frontS) {                          // n in front up to split, c behind after
          if (L && R) { const m = part(n, c.x1, n.x1); n.x1 = split; advance(c, split); before(); n = m; }
          else if (L) { n.x1 = split; advance(c, split); before(); return; }
          else if (R) { const p = part(c, split, c.x1), m = part(n, c.x1, n.x1); c.x1 = n.x0; n.x1 = split; after(n, p); pos = i + 3; n = m; }
          else { const p = part(c, split, c.x1); c.x1 = n.x0; n.x1 = split; after(n, p); return; }
        } else {                               // c in front up to split, n after
          if (L && R) { const m = part(n, split, n.x1); n.x1 = c.x0; c.x1 = split; before(); n = m; }
          else if (L) { const m = part(n, split, n.x1), p = part(c, n.x1, c.x1); c.x1 = split; n.x1 = c.x0; before(); row.splice(i + 2, 0, m, p); return; }
          else if (R) { c.x1 = split; advance(n, split); }
          else { const p = part(c, n.x1, c.x1); c.x1 = split; advance(n, split); after(n, p); return; }
        }
      } else if (frontS) {                     // n in front over the whole overlap
        if (L && R) remove();
        else if (L) { advance(c, n.x1); before(); return; }
        else if (R) c.x1 = n.x0;
        else { const p = part(c, n.x1, c.x1); c.x1 = n.x0; after(n, p); return; }
      } else {                                 // c in front over the whole overlap
        if (L && R) { const m = part(n, c.x1, n.x1); n.x1 = c.x0; before(); n = m; }
        else if (L) { n.x1 = c.x0; before(); return; }
        else if (R) advance(n, c.x1);
        else return;                           // n hidden
      }
    }
    if (next >= row.length) { row.splice(pos, 0, n); return; }
    i = next;
  }
}

// Clip span n against the opaque spans of the row (read only) and put its visible pieces at the head of vol (0x3d790's insertion part,
// 0x3de37..0x3e69e: the volume lists are not sorted, pieces are prepended). Same cases as insertSpan, but c is never changed, and an
// overlap of zero width is still depth-tested when n goes on to the right.
export function clipVolumeSpan(opaque, vol, n) {
  let i = 0;
  if (opaque.length === 0) { vol.unshift(n); return; }
  while (opaque[i].x1 < n.x0) { if (i + 1 >= opaque.length) { vol.unshift(n); return; } i++; }
  for (; i < opaque.length; i++) {
    const c = opaque[i];
    if (n.x1 <= c.x0) { vol.unshift(n); return; }
    const L = n.x0 < c.x0, R = n.x1 > c.x1;
    const s = Math.max(n.x0, c.x0), e = Math.min(n.x1, c.x1);
    if (s === e && !R) { vol.unshift(n); return; }
    const { frontS, frontE } = compare(n, c, s, e);
    if (frontS !== frontE) {
      const xi = crossing(n, c);
      const split = Math.max(s, xi) < e ? Math.max(s, xi) : e;
      if (frontS) {                            // n visible up to split, then hidden until c ends
        if (R) { const m = part(n, c.x1, n.x1); n.x1 = split; vol.unshift(n); n = m; }
        else { n.x1 = split; vol.unshift(n); return; }
      } else {                                 // n hidden up to split
        if (L && R) { const m = part(n, split, n.x1); n.x1 = c.x0; vol.unshift(n); n = m; }
        else if (L) { const m = part(n, split, n.x1); n.x1 = c.x0; vol.unshift(n); vol.unshift(m); return; }
        else if (R) advance(n, split);
        else { advance(n, split); vol.unshift(n); return; }
      }
    } else if (frontS) {                       // n in front over the whole overlap
      if (!R) { vol.unshift(n); return; }
    } else {                                   // n behind c over the whole overlap
      if (L && R) { const m = part(n, c.x1, n.x1); n.x1 = c.x0; vol.unshift(n); n = m; }
      else if (L) { n.x1 = c.x0; vol.unshift(n); return; }
      else if (R) advance(n, c.x1);
      else return;
    }
  }
  vol.unshift(n);
}

// The polygon edge walk shared by 0x3c2d0 and 0x3d790 (screen vertices {x, y, uz, vz, iz}, float32; reverse = item byte +0x30, the vertex
// order). u/z, v/z, 1/z gradients along x from the first three vertices; the left edge carries x, u/z, v/z, 1/z, the right edge x only;
// each row's span starts at ceil(xL) with the left edge's values moved to that pixel by the x gradients. emit(y, span) per covered row.
// volume = 0x3d790's precision: the 1/z gradient, the left edge's 1/z and its step stay doubles (QWORD stores), its v/z start uses the
// float32-rounded step.
function walkPolygon(vs, reverse, mat, volume, emit) {
  const n = vs.length, dir = reverse ? -1 : 1, [A, B, C] = vs;
  const det = (B.y - C.y) * (A.x - C.x) - (B.x - C.x) * (A.y - C.y);
  if (det === 0) return;
  const inv = ext(1 / det);
  const dyB = sub(B.y, C.y), dyA = sub(A.y, C.y);
  const grad = k => mul(sub(mul(sub(A[k], C[k]), dyB), mul(sub(B[k], C[k]), dyA)), inv);
  const duz = f32up(grad('uz')), dvz = f32up(grad('vz')), dizX = grad('iz'), diz = f32up(dizX), dizD = f64up(dizX);
  let top = 0, bottom = 0, minY = vs[0].y, maxY = vs[0].y;
  for (let k = 1; k < n; k++) { const y = vs[k].y; if (y < minY) { minY = y; top = k; } else if (y > maxY) { maxY = y; bottom = k; } }
  if (top === bottom) return;
  const ring = (k, d) => { k += d; return k < 0 ? n - 1 : k >= n ? 0 : k; };
  let y = ceilI(minY), left = top, right = top, leftRows = 0, rightRows = 0;
  let xL = 0, uL = 0, vL = 0, zL = 0, sx = 0, su = 0, sv = 0, sz = 0, xR = 0, slopeR = 0;
  for (;;) {
    // next left edge: steps of x, u/z, v/z, 1/z per row, values at the first covered row
    const a = vs[left], nl = ring(left, dir), b = vs[nl];
    leftRows = ceilI(b.y) - ceilI(a.y);
    if (leftRows > 0) {
      const pre = sub(ceilI(a.y), a.y), r = div(1, sub(b.y, a.y));
      const ex = mul(sub(b.x, a.x), r), eu = mul(sub(b.uz, a.uz), r), ev = mul(sub(b.vz, a.vz), r), ez = mul(sub(b.iz, a.iz), r);
      sx = f32up(ex); su = f32up(eu); sv = f32up(ev);
      xL = f32up(add(mul(ex, pre), a.x)); uL = f32up(add(mul(eu, pre), a.uz));
      if (volume) { sz = f64up(ez); vL = f32up(add(mul(sv, pre), a.vz)); zL = f64up(add(mul(sz, pre), a.iz)); }
      else { sz = f32up(ez); vL = f32up(add(mul(ev, pre), a.vz)); zL = f32up(add(mul(ez, pre), a.iz)); }
    }
    left = nl;
    while (leftRows > 0) {
      while (rightRows <= 0) {
        const c = vs[right], nr = ring(right, -dir), d = vs[nr];
        rightRows = ceilI(d.y) - ceilI(c.y);
        if (rightRows > 0) { slopeR = f32up(div(sub(d.x, c.x), sub(d.y, c.y))); xR = f32up(add(mul(sub(ceilI(c.y), c.y), slopeR), c.x)); }
        right = nr;
      }
      let cnt = Math.min(leftRows, rightRows);
      leftRows -= cnt; rightRows -= cnt;
      for (; cnt > 0; cnt--, y++) {
        const x0 = ceilI(xL), x1 = ceilI(xR);
        if (x1 > x0) {
          const p = x0 - xL;
          emit(y, { x0, x1, uz: addUp(duz * p, uL), vz: addUp(dvz * p, vL), iz: volume ? f32up(add(zL, mul(dizD, p))) : addUp(diz * p, zL), duz, dvz, diz, mat });
        }
        xL = addUp(xL, sx); xR = addUp(xR, slopeR); uL = addUp(uL, su); vL = addUp(vL, sv); zL = volume ? f64up(add(zL, sz)) : addUp(zL, sz);
      }
    }
    if (left === bottom) return;
  }
}
// 0x3c2d0: an opaque textured polygon into the rows (context lists +0x10)
export function insertPolygon(rows, vs, reverse, mat) { walkPolygon(vs, reverse, mat, false, (y, s) => insertSpan(rows[y], s)); }
// 0x3d790: a light-volume polygon (Loft05): its spans clipped against the opaque rows, the visible pieces into the back-face lists (+0x18)
// when the item is flagged back-facing, else into the front-face lists (+0x14)
export function insertVolumePolygon(rows, front, back, vs, reverse, mat) {
  const vol = reverse ? back : front;
  walkPolygon(vs, reverse, mat, true, (y, s) => clipVolumeSpan(rows[y], vol[y], s));
}
