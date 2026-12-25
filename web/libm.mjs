// double-double (about 106 bit) sin/cos/atan2/exp2m1/log2: correctly rounded in practice, which is what glibc returns
// (Unicorn's x87 helpers call the host libm on doubles; V8's fdlibm differs from glibc in 3..17% of the calls)
const SP = 134217729;
const two = (a, b) => { const s = a + b, v = s - a; return [s, (a - (s - v)) + (b - v)]; };
const qt = (a, b) => { const s = a + b; return [s, b - (s - a)]; };
const prod = (a, b) => { const p = a * b; let t = SP * a; const ah = t - (t - a), al = a - ah; t = SP * b; const bh = t - (t - b), bl = b - bh; return [p, ((ah * bh - p) + ah * bl + al * bh) + al * bl]; };
const add = (x, y) => { let [s, e] = two(x[0], y[0]); const [t, f] = two(x[1], y[1]); e += t; [s, e] = qt(s, e); e += f; return qt(s, e); };
const neg = x => [-x[0], -x[1]];
const sub = (x, y) => add(x, neg(y));
const mul = (x, y) => { let [p, e] = prod(x[0], y[0]); e += x[0] * y[1] + x[1] * y[0]; return qt(p, e); };
const mulD = (x, d) => { let [p, e] = prod(x[0], d); e += x[1] * d; return qt(p, e); };
const div = (x, y) => { const q1 = x[0] / y[0]; let r = sub(x, mulD(y, q1)); const q2 = r[0] / y[0]; r = sub(r, mulD(y, q2)); const q3 = r[0] / y[0]; let q = qt(q1, q2); return add(q, [q3, 0]); };
const D = a => [a, 0];
const PIO2 = [[1.5707963267948966, 6.123233995736766e-17], 0];   // pi/2 as dd + third part below
const P3 = -1.4973849048591698e-33;
const FACT = [D(1)]; for (let i = 1; i < 40; i++) FACT.push(mulD(FACT[i - 1], i));
const INV = FACT.map(f => div(D(1), f));
const LN2 = [0.6931471805599453, 2.3190468138462996e-17];
const reduce = x => { const k = Math.round(x / 1.5707963267948966); let r = sub(D(x), mulD(PIO2[0], k)); r = add(r, D(-k * P3)); return [k, r]; };   // k*P3 is below dd precision for |k|<1e6
const ser = (r, odd) => { const r2 = mul(r, r); let s = D(0); if (odd) { for (let n = 27; n >= 1; n -= 2) s = add(mul(s, r2), (n >> 1) & 1 ? neg(INV[n]) : INV[n]); return mul(s, r); } for (let n = 28; n >= 0; n -= 2) s = add(mul(s, r2), (n >> 1) & 1 ? neg(INV[n]) : INV[n]); return s; };

// Scalar (allocation-free) twins of reduce/ser/trigDD/div used by sin/cos/atan2: the same floating-point operations in the same order as the array versions above
// (bit-identical results, checked on random and demo inputs), results in the module registers H/L.
const HL = new Float64Array(2);   // HL[0] = HL[0], HL[1] = HL[1] (typed array: module-level let doubles get boxed)
const ddadd = (x0, x1, y0, y1) => { let s = x0 + y0; const v = s - x0; let e = (x0 - (s - v)) + (y0 - v); const t = x1 + y1, w = t - x1, f = (x1 - (t - w)) + (y1 - w);
  e += t; let s2 = s + e; e = e - (s2 - s); s = s2; e += f; s2 = s + e; HL[1] = e - (s2 - s); HL[0] = s2; };
const ddmul = (x0, x1, y0, y1) => { const p = x0 * y0; let t = SP * x0; const ah = t - (t - x0), al = x0 - ah; t = SP * y0; const bh = t - (t - y0), bl = y0 - bh;
  let e = ((ah * bh - p) + ah * bl + al * bh) + al * bl; e += x0 * y1 + x1 * y0; const s = p + e; HL[1] = e - (s - p); HL[0] = s; };
const ddmulD = (x0, x1, d) => { const p = x0 * d; let t = SP * x0; const ah = t - (t - x0), al = x0 - ah; t = SP * d; const bh = t - (t - d), bl = d - bh;
  let e = ((ah * bh - p) + ah * bl + al * bh) + al * bl; e += x1 * d; const s = p + e; HL[1] = e - (s - p); HL[0] = s; };
const dddiv = (x0, x1, y0, y1) => { const q1 = x0 / y0; ddmulD(y0, y1, q1); ddadd(x0, x1, -HL[0], -HL[1]); let r0 = HL[0], r1 = HL[1]; const q2 = r0 / y0; ddmulD(y0, y1, q2); ddadd(r0, r1, -HL[0], -HL[1]);
  const q3 = HL[0] / y0; const s = q1 + q2, e = q2 - (s - q1); ddadd(s, e, q3, 0); };
const INVN = INV.map(v => [-v[0], -v[1]]);
const P0 = PIO2[0][0], P1 = PIO2[0][1];
let RK = 0;   // reduce: k in RK, r in HL[0]/HL[1]
const reduceS = x => { const k = Math.round(x / 1.5707963267948966); ddmulD(P0, P1, k); ddadd(x, 0, -HL[0], -HL[1]); ddadd(HL[0], HL[1], -k * P3, 0); RK = k; };
const serS = (r0, r1, odd) => { ddmul(r0, r1, r0, r1); const q0 = HL[0], q1 = HL[1]; let s0 = 0, s1 = 0;
  if (odd) { for (let n = 27; n >= 1; n -= 2) { ddmul(s0, s1, q0, q1); const I = (n >> 1) & 1 ? INVN[n] : INV[n]; ddadd(HL[0], HL[1], I[0], I[1]); s0 = HL[0]; s1 = HL[1]; } ddmul(s0, s1, r0, r1); return; }
  for (let n = 28; n >= 0; n -= 2) { ddmul(s0, s1, q0, q1); const I = (n >> 1) & 1 ? INVN[n] : INV[n]; ddadd(HL[0], HL[1], I[0], I[1]); s0 = HL[0]; s1 = HL[1]; } };
const trigS = (x, wantSin) => { reduceS(x); const k = RK; const q = ((k % 4) + 4) % 4; const useSin = wantSin ? (q & 1) === 0 : (q & 1) === 1; serS(HL[0], HL[1], useSin);
  if (wantSin ? q >= 2 : (q === 1 || q === 2)) { HL[0] = -HL[0]; HL[1] = -HL[1]; } };
const sinS = x => { if (x === 0 || !isFinite(x) || Math.abs(x) > 1e5) return Math.sin(x); trigS(x, true); return HL[0]; };
const cosS = x => { if (!isFinite(x) || Math.abs(x) > 1e5) return Math.cos(x); trigS(x, false); return HL[0]; };
const atan2S = (y, x) => {
  if (!x || !y || !isFinite(x) || !isFinite(y) || Math.abs(x) > 1e150 || Math.abs(y) > 1e150 || (Math.abs(x) < 1e-150 && Math.abs(y) < 1e-150)) return Math.atan2(y, x);
  const a = Math.atan2(y, x); trigS(a, true); const s0 = HL[0], s1 = HL[1]; trigS(a, false); const c0 = HL[0], c1 = HL[1];
  ddmulD(c0, c1, y); const m0 = HL[0], m1 = HL[1]; ddmulD(s0, s1, x); ddadd(m0, m1, -HL[0], -HL[1]); const n0 = HL[0], n1 = HL[1];
  ddmulD(c0, c1, x); const k0 = HL[0], k1 = HL[1]; ddmulD(s0, s1, y); ddadd(k0, k1, HL[0], HL[1]); const d0 = HL[0], d1 = HL[1];
  dddiv(n0, n1, d0, d1); ddadd(a, 0, HL[0], HL[1]); return HL[0]; };
const LN0 = LN2[0], LN1 = LN2[1];
const pow2S = x => { if (!isFinite(x) || Math.abs(x) > 1000) return Math.pow(2, x); const n = Math.round(x), r = x - n;
  ddmulD(LN0, LN1, r); const t0 = HL[0], t1 = HL[1]; const k = Math.round(t0 / LN0); ddmulD(LN0, LN1, k); ddadd(t0, t1, -HL[0], -HL[1]); const r0 = HL[0], r1 = HL[1];
  let s0 = 1, s1 = 0; for (let m = 27; m >= 1; m--) { dddiv(r0, r1, m, 0); ddmul(s0, s1, HL[0], HL[1]); ddadd(1, 0, HL[0], HL[1]); s0 = HL[0]; s1 = HL[1]; }
  return (s0 + s1) * Math.pow(2, n); };
const INVL = []; for (let n = 1; n <= 47; n += 2) INVL[n] = div(D(1), D(n));
const logS = x => { if (!(x > 0) || !isFinite(x) || x < 1e-300) return Math.log(x); let e = Math.floor(Math.log2(x)); let m = x / Math.pow(2, e); if (m > Math.SQRT2) { m /= 2; e++; } else if (m < Math.SQRT1_2) { m *= 2; e--; }
  ddadd(m, 0, -1, -0); const a0 = HL[0], a1 = HL[1]; ddadd(m, 0, 1, 0); dddiv(a0, a1, HL[0], HL[1]); const d0 = HL[0], d1 = HL[1]; ddmul(d0, d1, d0, d1); const q0 = HL[0], q1 = HL[1];
  let t0 = 0, t1 = 0; for (let n = 47; n >= 1; n -= 2) { ddmul(t0, t1, q0, q1); ddadd(HL[0], HL[1], INVL[n][0], INVL[n][1]); t0 = HL[0]; t1 = HL[1]; }
  ddmul(t0, t1, d0, d1); ddmulD(HL[0], HL[1], 2); const v0 = HL[0], v1 = HL[1]; ddmulD(LN0, LN1, e); ddadd(HL[0], HL[1], v0, v1); return HL[0]; };
export const REF = { pow20: x => pow20(x), log0: x => log0(x), pow2S, logS, sin0: x => sin0(x), cos0: x => cos0(x), atan20: (y, x) => atan20(y, x), sinS, cosS, atan2S };
const trigDD = (x, wantSin) => { const [k, r] = reduce(x); const q = ((k % 4) + 4) % 4; const useSin = wantSin ? (q & 1) === 0 : (q & 1) === 1; const v = ser(r, useSin); return (wantSin ? q >= 2 : (q === 1 || q === 2)) ? neg(v) : v; };
const sin0 = x => x === 0 || !isFinite(x) || Math.abs(x) > 1e5 ? Math.sin(x) : trigDD(x, true)[0];
const cos0 = x => !isFinite(x) || Math.abs(x) > 1e5 ? Math.cos(x) : trigDD(x, false)[0];
const atan20 = (y, x) => {
  if (!x || !y || !isFinite(x) || !isFinite(y) || Math.abs(x) > 1e150 || Math.abs(y) > 1e150 || (Math.abs(x) < 1e-150 && Math.abs(y) < 1e-150)) return Math.atan2(y, x);
  const a = Math.atan2(y, x), s = trigDD(a, true), c = trigDD(a, false);
  const num = sub(mulD(c, y), mulD(s, x)), den = add(mulD(c, x), mulD(s, y));
  return add(D(a), div(num, den))[0];
};
const expDD = t => { const k = Math.round(t[0] / LN2[0]); let r = sub(t, mulD(LN2, k)); let s = D(1); for (let n = 27; n >= 1; n--) s = add(D(1), mul(s, div(r, D(n)))); return [s, k]; };
// 2^x as glibc pow(2.0, x) (correctly rounded)
const pow20 = x => { if (!isFinite(x) || Math.abs(x) > 1000) return Math.pow(2, x); const n = Math.round(x), r = x - n; const [s] = expDD(mulD(LN2, r)); return (s[0] + s[1]) * Math.pow(2, n); };
// natural log as glibc log(x)
const log0 = x => { if (!(x > 0) || !isFinite(x) || x < 1e-300) return Math.log(x); let e = Math.floor(Math.log2(x)); let m = x / Math.pow(2, e); if (m > Math.SQRT2) { m /= 2; e++; } else if (m < Math.SQRT1_2) { m *= 2; e--; }
  const md = D(m), sdd = div(sub(md, D(1)), add(md, D(1))), s2 = mul(sdd, sdd); let t = D(0); for (let n = 47; n >= 1; n -= 2) t = add(mul(t, s2), div(D(1), D(n))); const l = add(mulD(LN2, e), mulD(mul(t, sdd), 2)); return l[0]; };

// Exceptions: the few inputs where glibc's result is not the correctly rounded one (found by re/rc/mkexc.py from the inputs the demo really uses; the tables are loaded with loadExc).
// Keys are the 16 hex digits of the float64 input(s). LOGM (a Map) records every call + our result, for mkexc.py.
const _b = new Float64Array(1), _u = new Uint32Array(_b.buffer), hx = x => { _b[0] = x; return _u[1].toString(16).padStart(8, '0') + _u[0].toString(16).padStart(8, '0'); };
export const EXC = { sin: Object.create(null), cos: Object.create(null), pow2: Object.create(null), log: Object.create(null), atan2: Object.create(null) };
let EXN = false;   // no table loaded and no logging: skip the hex keys (they were most of the libm time)
export const loadExc = o => { for (const n in EXC) Object.assign(EXC[n], o[n] || {}); EXN = true; };
export const LOGM = { m: null };
const w1 = (n, f) => x => { if (!EXN && !LOGM.m) return f(x); const k = hx(x), e = EXC[n][k]; const r = e !== undefined ? e : f(x); if (LOGM.m) LOGM.m.set(n + k, r); return r; };
// Fast sin and cos with the same results as sinS and cosS: after the same double-double reduction only the first terms of the series are summed in double-double, the
// small rest in double. eps bounds the error of that; when it could change the rounding of the result (a few arguments in a hundred) the full series decides.
const S5 = 1 / 120, S7 = -1 / 5040, S9 = 1 / 362880, S11 = -1 / 39916800, S13 = 1 / 6227020800, S15 = -1 / 1307674368000, S17 = 1 / 355687428096000, S19 = -1 / 121645100408832000;
const C4 = 1 / 24, C6 = -1 / 720, C8 = 1 / 40320, C10 = -1 / 3628800, C12 = 1 / 479001600, C14 = -1 / 87178291200, C16 = 1 / 20922789888000, C18 = -1 / 6402373705728000;
const NSIXTH0 = INVN[3][0], NSIXTH1 = INVN[3][1];
const trigF = (x, quarter) => {   // sin(x + quarter * pi/2)
  reduceS(x); const q = (RK + quarter) & 3, r0 = HL[0], r1 = HL[1]; let eps;
  ddmul(r0, r1, r0, r1); const q0 = HL[0], q1 = HL[1], q4 = q0 * q0;
  if (q & 1) {
    const rest = q4 * (C4 + q0 * (C6 + q0 * (C8 + q0 * (C10 + q0 * (C12 + q0 * (C14 + q0 * (C16 + q0 * C18)))))));
    ddadd(1, 0, -0.5 * q0, -0.5 * q1); ddadd(HL[0], HL[1], rest, 0); eps = q4 * 3e-17 + 2e-19;
  } else {
    const r5 = q4 * r0, rest = r5 * (S5 + q0 * (S7 + q0 * (S9 + q0 * (S11 + q0 * (S13 + q0 * (S15 + q0 * (S17 + q0 * S19)))))));
    ddmul(q0, q1, r0, r1); ddmul(HL[0], HL[1], NSIXTH0, NSIXTH1); ddadd(r0, r1, HL[0], HL[1]); ddadd(HL[0], HL[1], rest, 0); eps = Math.abs(r5) * 6e-18 + Math.abs(r0) * 1e-19;
  }
  const h = HL[0], l = HL[1]; if (h + (l + eps) !== h || h + (l - eps) !== h) return NaN;
  return q & 2 ? -h : h; };
const sinF = x => { if (x === 0 || !(Math.abs(x) <= 1e5)) return Math.sin(x); const v = trigF(x, 0); return v === v ? v : sinS(x); };
const cosF = x => { if (!(Math.abs(x) <= 1e5)) return Math.cos(x); const v = trigF(x, 1); return v === v ? v : cosS(x); };
export const sin = w1('sin', sinF), cos = w1('cos', cosF), pow2 = w1('pow2', pow2S), log = w1('log', logS);
export const atan2 = (y, x) => { if (!EXN && !LOGM.m) return atan2S(y, x); const k = hx(y) + hx(x), e = EXC.atan2[k]; const r = e !== undefined ? e : atan2S(y, x); if (LOGM.m) LOGM.m.set('atan2' + k, r); return r; };
