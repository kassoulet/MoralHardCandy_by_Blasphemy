// Polygon rasterizers and the scaled blit of the vicky softrender engine, readable port.
//   flatPoly     0x3fd50  flat convex polygon, one span call per row
//   texturedPoly 0x40660  perspective-correct textured polygon: plane gradients of u/z, v/z, 1/z, then 16x16 blocks with affine
//                         interpolation inside (exact divides at the block corners), per-row exact ends at the polygon border
//   stretchBlit  0x2f8e0  centred scaled blit of a view into another, one row-function call
// x87 model of the original (control word 0x0b3f while these run: 64-bit mantissa, rounding UP): intermediate values are doubles here,
// every float32 store rounds toward +infinity (f32up) and every fistp is a ceil. Verified against the instruction-level recompiles
// (re/oracle/*_gen.js) call by call: tools/rastertest.mjs.
// Surfaces: {buf: Uint32Array, w, h, pitch} with pitch in pixels (dwords). Vertices: objects with float32 values.

const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
// float32 store with rounding toward +infinity
export function f32up(x) {
  F32[0] = x; const r = F32[0];
  if (r >= x || x !== x) return r;
  U32[0] += r < 0 ? -1 : 1;
  return F32[0];
}
// fistp with rounding toward +infinity, wrapped to int32 like the 32-bit store
const ceilI = x => Math.ceil(x) | 0;
// the engine's table of float32 1/n (0x107bd0), n = 1..16
const RECIP = new Float32Array(17); for (let n = 1; n <= 16; n++) RECIP[n] = 1 / n;

// Walk the vertex ring: the next index in direction dir, wrapping around.
const ring = (i, dir, n) => { i += dir; return i < 0 ? n - 1 : i >= n ? 0 : i; };

// Topmost and bottommost vertices (first one wins on ties; a vertex that lowers the minimum is not tested as maximum).
function topBottom(vs) {
  let top = 0, bottom = 0, minY = vs[0].y, maxY = vs[0].y;
  for (let i = 1; i < vs.length; i++) {
    const y = vs[i].y;
    if (y < minY) { minY = y; top = i; }
    else if (y > maxY) { maxY = y; bottom = i; }
  }
  return { top, bottom, minY };
}

// An edge from vertex a to vertex b: rows to cover (ceil(b.y) - ceil(a.y)), x slope and x at the first covered row.
function edge(a, b) {
  const yA = ceilI(a.y), rows = ceilI(b.y) - yA;
  if (rows <= 0) return { rows, slope: 0, x: 0, valid: false };
  const slope = f32up((b.x - a.x) / (b.y - a.y));
  const x = f32up((yA - a.y) * slope + a.x);
  return { rows, slope, x, valid: true };
}

// 0x3fd50: flat polygon. span(buf, start, count) fills count pixels from buf[start]. reverse = item byte +0x30 (vertex order).
export function flatPoly(surf, vs, span, reverse = false) {
  const n = vs.length, dir = reverse ? -1 : 1;
  const { top, bottom, minY } = topBottom(vs);
  if (top === bottom) return;
  let row = ceilI(minY) * surf.pitch;
  let left = top, right = top;
  let leftRows = 0, rightRows = 0, xL = 0, xR = 0, slopeL = 0, slopeR = 0;
  for (;;) {
    // left edge advances along +dir until it covers rows (the polygon ends when it reaches the bottom vertex)
    const next = ring(left, dir, n), e = edge(vs[left], vs[next]);
    leftRows = e.rows; if (e.valid) { slopeL = e.slope; xL = e.x; }
    left = next;
    if (leftRows <= 0) { if (left === bottom) return; continue; }
    while (leftRows > 0) {
      while (rightRows <= 0) {   // right edge advances along -dir
        const nr = ring(right, -dir, n), er = edge(vs[right], vs[nr]);
        rightRows = er.rows; if (er.valid) { slopeR = er.slope; xR = er.x; }
        right = nr;
      }
      const rows = Math.min(leftRows, rightRows);
      leftRows -= rows; rightRows -= rows;
      for (let k = 0; k < rows; k++) {
        const x0 = ceilI(xL), x1 = ceilI(xR);
        if (x1 - x0 > 0) span(surf.buf, row + x0, x1 - x0);
        xL = f32up(xL + slopeL); xR = f32up(xR + slopeR); row += surf.pitch;
      }
    }
    if (left === bottom) return;
  }
}

// 0x40060: affine textured triangle (polygons with more vertices are fanned from vertex 0 by 0x405c0). vs = [{x, y, u, v}] float32 (u, v in
// texture units, vertex +0x38/+0x3c), texScale = f(texture width * 65536). du/dx and dv/dx from the first three vertices (determinant and its
// reciprocal at the demo's CW 0x127f, the rest at 0x0b3f: stores round up, fistp = ceil); the left edge carries x, u, v (steps stored float32,
// start values from the unrounded steps), the right edge x only; per row u = ceil((du/dx * f32up(x0 - xL) + uL) * texScale), likewise v.
// span(buf, start, count, u, v, du, dv): 16.16 texture coordinates.
export function affinePoly(surf, vs, texScale, span, reverse = false) {
  const n = vs.length, dir = reverse ? -1 : 1, A = vs[0], B = vs[1], C = vs[2];
  const det = (B.y - C.y) * (A.x - C.x) - (B.x - C.x) * (A.y - C.y);
  if (det === 0) return;
  const inv = 1 / det;
  const dudx = ((B.y - C.y) * (A.u - C.u) - (B.u - C.u) * (A.y - C.y)) * inv;
  const dvdx = ((B.y - C.y) * (A.v - C.v) - (B.v - C.v) * (A.y - C.y)) * inv;
  const dudxF = f32up(dudx), dvdxF = f32up(dvdx), du = ceilI(dudx * texScale), dv = ceilI(dvdx * texScale);
  const { top, bottom, minY } = topBottom(vs);
  if (top === bottom) return;
  let row = ceilI(minY) * surf.pitch, left = top, right = top, rightRows = 0;
  let xL = 0, uL = 0, vL = 0, sL = 0, sU = 0, sV = 0, xR = 0, sR = 0;
  for (;;) {
    const next = ring(left, dir, n), a = vs[left], b = vs[next];
    const yA = ceilI(a.y); let leftRows = ceilI(b.y) - yA;
    if (leftRows > 0) {
      const fr = yA - a.y, r = 1 / (b.y - a.y), slope = (b.x - a.x) * r, eu = (b.u - a.u) * r, ev = (b.v - a.v) * r;
      sL = f32up(slope); sU = f32up(eu); sV = f32up(ev);
      xL = f32up(slope * fr + a.x); uL = f32up(eu * fr + a.u); vL = f32up(ev * fr + a.v);
    }
    left = next;
    while (leftRows > 0) {
      while (rightRows <= 0) {
        const nr = ring(right, -dir, n), er = edge(vs[right], vs[nr]);
        rightRows = er.rows; if (er.valid) { sR = er.slope; xR = er.x; }
        right = nr;
      }
      const rows = Math.min(leftRows, rightRows);
      leftRows -= rows; rightRows -= rows;
      for (let k = 0; k < rows; k++) {
        const x0 = ceilI(xL), x1 = ceilI(xR), fx = f32up(x0 - xL);
        const u = ceilI((dudxF * fx + uL) * texScale), v = ceilI((dvdxF * fx + vL) * texScale);
        if (x1 - x0 > 0) span(surf.buf, row + x0, x1 - x0, u, v, du, dv);
        xL = f32up(xL + sL); xR = f32up(xR + sR); uL = f32up(uL + sU); vL = f32up(vL + sV); row += surf.pitch;
      }
    }
    if (left === bottom) return;
  }
}
// 0x835e7: additive (paddusb) nearest-texel span, texel offset ((u & mask) >> 14 | (v & mask) >> 6) bytes, i.e. a 256-dword row stride
export function addTextureSpan(texBuf, mask) {
  return (buf, i, n, u, v, du, dv) => {
    while (n-- > 0) {
      buf[i] = addSat(buf[i], texBuf[(((u & mask) >>> 14) | ((v & mask) >>> 6)) >>> 2]); i++;
      u = (u + du) | 0; v = (v + dv) | 0;
    }
  };
}

// Plane gradients of a textured polygon (0x406e0..0x40a5c), taken on the consecutive vertex triple (A,B,C) with the largest |area|.
// Returns d/dx and d/dy of 1/z, u/z, v/z and their values at the screen origin; u and v are scaled by texture width * 65536 (16.16).
function gradients(vs, texScale) {
  let best = 0, det = 0, maxAbs = -1;
  for (let k = 0; k + 2 < vs.length; k++) {
    const A = vs[k], B = vs[k + 1], C = vs[k + 2];
    const d = (B.y - C.y) * (A.x - C.x) - (B.x - C.x) * (A.y - C.y);
    const a = 0 > d ? -d : d;
    if (a > maxAbs) { maxAbs = a; det = d; best = k; }
  }
  const A = vs[best], B = vs[best + 1], C = vs[best + 2];
  const inv = 1 / det;
  // differences to C: the float32-rounded copies are kept where the original reloads them, the others stay at extended precision
  const dAizF = f32up(A.iz - C.iz), dAuF = f32up(A.uz - C.uz), dAvF = f32up(A.vz - C.vz);
  const dBizF = f32up(B.iz - C.iz), dBxF = f32up(B.x - C.x), dBuF = f32up(B.uz - C.uz), dBvF = f32up(B.vz - C.vz), dAxF = f32up(A.x - C.x);
  const dAy = A.y - C.y, dBy = B.y - C.y;
  const izDx = f32up(((A.iz - C.iz) * dBy - dBizF * dAy) * inv);
  let uDx = f32up(((A.uz - C.uz) * dBy - (B.uz - C.uz) * dAy) * inv);
  let vDx = f32up((dBy * (A.vz - C.vz) - dAy * (B.vz - C.vz)) * inv);
  const izDy = f32up((dAizF * dBxF - dBizF * dAxF) * -inv);
  let uDy = f32up((dAuF * dBxF - dBuF * dAxF) * -inv);
  let vDy = f32up((dAvF * dBxF - dBvF * dAxF) * -inv);
  let u0 = f32up((A.uz - A.x * uDx) - A.y * uDy);
  let v0 = f32up((A.vz - A.x * vDx) - A.y * vDy);
  uDx = f32up(uDx * texScale); vDx = f32up(vDx * texScale); uDy = f32up(uDy * texScale);
  const iz0 = f32up((A.iz - A.x * izDx) - A.y * izDy);
  u0 = f32up(u0 * texScale); vDy = f32up(vDy * texScale); v0 = f32up(v0 * texScale);
  return { izDx, izDy, iz0, uDx, uDy, u0, vDx, vDy, v0 };
}

// 0x40660: textured polygon. tex = {w, mask} (mask = material +0xc, shifted left 16 by the engine).
// span(buf, start, count, u, v, du, dv): 16.16 texture coordinates (u, v already scaled to texels), count <= 16.
export function texturedPoly(surf, vs, tex, span, reverse = false) {
  const n = vs.length, dir = reverse ? -1 : 1, pitch = surf.pitch;
  const g = gradients(vs, f32up(tex.w * 65536));
  const { top, bottom, minY } = topBottom(vs);
  let y = ceilI(minY), row = y * pitch;
  let left = top, right = top, leftRows = 0, rightRows = 0, xL = 0, xR = 0, slopeL = 0, slopeR = 0;
  // the corner values of the previous 16-px block on the same band, reused as the left corners of the next one
  const prev = { u: 0, v: 0, ub: 0, vb: 0 };
  for (;;) {
    if (leftRows <= 0) {
      if (left === bottom) return;
      const next = ring(left, dir, n), e = edge(vs[left], vs[next]);
      leftRows = e.rows; if (e.valid) { slopeL = e.slope; xL = e.x; }
      left = next;
      continue;
    }
    while (rightRows <= 0) {
      const nr = ring(right, -dir, n), er = edge(vs[right], vs[nr]);
      rightRows = er.rows; if (er.valid) { slopeR = er.slope; xR = er.x; }
      right = nr;
    }
    // a band of up to 16 rows where both edges are straight
    const rows = Math.min(leftRows, rightRows, 16);
    const xLlast = f32up((rows - 1) * slopeL + xL), xRlast = f32up((rows - 1) * slopeR + xR);
    let leftMin, leftMax, rightMax, rightMin;
    if (0 >= slopeL) { leftMin = ceilI(xLlast); leftMax = ceilI(xL); } else { leftMin = ceilI(xL); leftMax = ceilI(xLlast); }
    if (0 <= slopeR) { rightMax = ceilI(xRlast); rightMin = ceilI(xR); } else { rightMax = ceilI(xR); rightMin = ceilI(xRlast); }
    if (leftMin <= 0) leftMin = 0;
    let end = rightMax + 1; if (end >= surf.w) end = surf.w;
    let haveCorners = false;
    for (let bx = leftMin & ~15; bx < end; bx += 16) {
      if (bx >= leftMax && bx + 16 <= rightMin) {
        // the whole 16 x rows block is inside: exact u,v at its four corners, affine inside
        const X = f32up(bx + 16), Yb = f32up(y + rows), rn = RECIP[rows];
        let uL, vL, uLb, vLb;
        if (haveCorners) { uL = prev.u; vL = prev.v; uLb = prev.ub; vLb = prev.vb; }
        else {
          const yf = f32up(y), a = f32up(g.izDx * bx + g.iz0), izL = f32up(1 / (g.izDy * yf + a));
          const b = f32up(g.uDx * bx + g.u0), c = bx * g.vDx + g.v0;
          uL = f32up((g.uDy * yf + b) * izL);
          vL = f32up((g.vDy * yf + c) * izL);
          const izLb = 1 / (g.izDy * Yb + a);
          uLb = f32up((g.uDy * Yb + b) * izLb);
          vLb = f32up((c + Yb * g.vDy) * izLb);
        }
        const yf = f32up(y), a = f32up(g.izDx * X + g.iz0), izR = f32up(1 / (g.izDy * yf + a));
        const b = f32up(g.uDx * X + g.u0), c = f32up(X * g.vDx + g.v0);
        const uR = f32up(f32up(g.uDy * yf + b) * izR), vR = f32up((g.vDy * yf + c) * izR);
        haveCorners = true;
        const uRowStep = f32up((uLb - uL) * rn), vRowStep = f32up((vLb - vL) * rn);
        const izRb = 1 / (g.izDy * Yb + a);
        const uRb = f32up((g.uDy * Yb + b) * izRb), vRb = f32up(izRb * (Yb * g.vDy + c));
        prev.u = uR; prev.v = vR; prev.ub = uRb; prev.vb = vRb;
        const du = f32up((uR - uL) * 0.0625), dv = f32up(0.0625 * (vR - vL));
        let u = ceilI(uL), v = ceilI(vL), dui = ceilI(du), dvi = ceilI(dv);
        const uStep = ceilI(uRowStep), vStep = ceilI(vRowStep);
        const duStep = ceilI(((uRb - uLb) * 0.0625 - du) * rn), dvStep = ceilI(((vRb - vLb) * 0.0625 - dv) * rn);
        let dst = row + bx;
        for (let k = 0; k < rows; k++) {
          span(surf.buf, dst, 16, u, v, dui, dvi);
          u = (u + uStep) | 0; v = (v + vStep) | 0; dui = (dui + duStep) | 0; dvi = (dvi + dvStep) | 0; dst += pitch;
        }
      } else {
        // block crossed by an edge: each row clipped to the block, exact u,v at both ends, affine between
        // (this path leaves the corner cache alone: a later full block on the band reuses corners that may not be adjacent, as the original does)
        let xl = xL, xr = xR, dst = row, yy = y;
        for (let k = 0; k < rows; k++) {
          let x0 = ceilI(xl); if (x0 < bx) x0 = bx;
          let x1 = ceilI(xr); if (x1 > bx + 16) x1 = bx + 16;
          const cnt = x1 - x0;
          if (cnt > 0) {
            const yIz = f32up(g.izDy * yy), izl = f32up(1 / ((g.izDx * x0 + g.iz0) + yIz));
            const yU = f32up(g.uDy * yy);
            const ul = f32up(((g.uDx * x0 + g.u0) + yU) * izl);
            const vl = f32up(((x0 * g.vDx + g.v0) + yy * g.vDy) * izl);
            const izr = 1 / ((g.izDx * x1 + g.iz0) + yIz);
            const ur = f32up(((g.uDx * x1 + g.u0) + yU) * izr);
            const vr = f32up((yy * g.vDy + (x1 * g.vDx + g.v0)) * izr);
            span(surf.buf, dst + x0, cnt, ceilI(ul), ceilI(vl), ceilI((ur - ul) * RECIP[cnt]), ceilI((vr - vl) * RECIP[cnt]));
          }
          xr = f32up(xr + slopeR); xl = f32up(xl + slopeL); dst += pitch; yy++;
        }
      }
    }
    y += rows; xL = f32up(rows * slopeL + xL); xR = f32up(rows * slopeR + xR);
    leftRows -= rows; rightRows -= rows; row += pitch * rows;
  }
}

// 0x83540: nearest-texel span for a 256-texel-wide texture of pitch 256 pixels; mask = (material +0xc) << 16
export function textureSpan(texBuf, mask) {
  return (buf, i, n, u, v, du, dv) => {
    while (n-- > 0) {
      buf[i++] = texBuf[(((u & mask) >>> 14) | ((v & mask) >>> 6)) >>> 2];
      u = (u + du) | 0; v = (v + dv) | 0;
    }
  };
}
// dst*w >> 8 on the three colour bytes (w = 0..255), fourth byte cleared; and the per-byte wrapping sum of two such colours
export const scale3 = (d, w) => ((((d & 0xff00ff) * w >>> 8) & 0xff00ff) | (((d & 0xff00) * w >>> 8) & 0xff00));
export const wrapAdd3 = (a, b) => (((a & 0xff00ff) + (b & 0xff00ff)) & 0xff00ff) | (((a & 0xff00) + (b & 0xff00)) & 0xff00);
// saturated per-byte add (paddusb)
export function addSat(d, c) {
  // all four bytes at once: add the low 7 bits of each, then bit 7 without carry; a byte that overflowed becomes 255
  const s = (d & 0x7f7f7f7f) + (c & 0x7f7f7f7f), over = ((d & c) | ((d | c) & s)) & 0x80808080;
  return ((s ^ ((d ^ c) & 0x80808080)) | ((over << 1) - (over >>> 7))) >>> 0;
}
// 0x83301: dst = paddusb(dst, colour)
export const addSpan = colour => (buf, i, n) => { for (const e = i + n; i < e; i++) buf[i] = addSat(buf[i], colour); };
// 0x834ce: dst = paddusb((dst >> 1) & 0x7f7f7f7f, colour)
export const halfAddSpan = colour => (buf, i, n) => { for (const e = i + n; i < e; i++) buf[i] = addSat(buf[i] >>> 1 & 0x7f7f7f7f, colour); };

// 0x2f8e0: blit src scaled by (sx, sy) and centred at (cx, cy) into dst, clipped to dst. All four parameters are float32.
// row(dstStart, u0, v0, du, dv, w, h): 16.16 source coordinates. The clamps are the expansion of MIN(MAX(..)) macros:
// the first test uses the extended-precision size, the value kept is recomputed from the float32-rounded size.
export function stretchBlit(dst, src, cx, cy, sx, sy, row) {
  const wExt = src.w * sx, hExt = src.h * sy, w = f32up(wExt), h = f32up(hExt);
  const clampLow = (first, again, hi) => { const m = 0 < first ? first : 0; if (m >= hi) return hi; const r = again(); return 0 >= r ? 0 : r; };
  const clampHigh = (first, again, hi) => { const m = 0 >= first ? 0 : first; if (m >= hi) return hi; const r = again(); return 0 >= r ? 0 : r; };
  const xa = clampLow(cx - wExt * 0.5, () => cx - w * 0.5, dst.w);
  const xb = clampHigh(cx + w * 0.5, () => cx + w * 0.5, dst.w);
  const ya = clampHigh(cy - h * 0.5, () => cy - h * 0.5, dst.h);
  const yb = clampHigh(cy + h * 0.5, () => cy + h * 0.5, dst.h);
  const X0 = ceilI(f32up(xa)), Y0 = ceilI(f32up(ya)), X1 = ceilI(f32up(xb)), Y1 = ceilI(f32up(yb));
  const isx = 1 / sx, isxF = f32up(isx), isyF = f32up(1 / sy);
  const du = ceilI(isx * 65536 + -1), dv = ceilI(isyF * 65536 + -1);
  const u0 = ceilI(((X0 - cx) * isxF + src.w * 0.5) * 65536);
  const v0 = ceilI(((Y0 - cy) * isyF + src.h * 0.5) * 65536);
  const bw = X1 - X0, bh = Y1 - Y0;
  if (bw > 0 && bh > 0) row(Y0 * dst.pitch + X0, u0, v0, du, dv, bw, bh);
}
// 0x827b2 on every row of a stretchBlit: dst = paddusb(dst, nearest texel), 16.16 steps (du, dv). src = {d, pitch}; for a source one texel wide (the flash) a row has one colour.
export function addTexels(buf, pitch, src, start, u0, v0, du, dv, w, h) {
  const tex = src.d, oneColour = src.pitch === 1 && u0 >= 0 && u0 + (w - 1) * du < 65536;
  for (let y = 0, v = v0 >>> 0, d = start; y < h; y++, v = (v + dv) >>> 0, d += pitch) {
    const row = (v >>> 16) * src.pitch;
    if (oneColour) { const c = tex[row]; if (c) addRun(buf, d, w, c); continue; }
    for (let x = 0, u = u0 >>> 0; x < w; x++, u = (u + du) >>> 0) { const c = tex[row + (u >>> 16)]; if (c) buf[d + x] = addSat(buf[d + x], c); }
  }
}
function addRun(buf, i, n, colour) { for (const e = i + n; i < e; i++) buf[i] = addSat(buf[i], colour); }
// 0x83417: dst = paddusb((dst >> 1) & 0x7f7f7f7f, (colour >> 1) & 0x7f7f7f7f) (average of the pixel and the colour)
export const avgSpan = colour => { const c = colour >>> 1 & 0x7f7f7f7f; return (buf, i, n) => { for (const e = i + n; i < e; i++) buf[i] = addSat(buf[i] >>> 1 & 0x7f7f7f7f, c); }; };
// 0x43880: gradient of count entries from colour B to colour A (float r, g, b), from index start: d = f((A - B) * (1/count)) per channel,
// c = f(B + 0.5), entry = trunc(c) per channel (0x4414c rounds toward zero), c = f(c + d)
export function gradient(pal,B,A,start,count){ const f=Math.fround;
  const d=[0,1,2].map(i=>f((A[i]-B[i])*(1/count))), c=B.map(v=>f(v+0.5));
  for(let i=0;i<count;i++){ pal[start+i]=((Math.trunc(c[0])&255)<<16|(Math.trunc(c[1])&255)<<8|(Math.trunc(c[2])&255))>>>0; for(let j=0;j<3;j++) c[j]=f(c[j]+d[j]); }
}
