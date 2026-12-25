// core.mjs - drives the recompiled CANDYD.EXE (js/mhc.gen.mjs on js/x86rt.mjs) one frame at a time; shared by the node tools and the web worker.
// Schedule = re/gold.py exactly: frame k at demo time t = k*0.04 (pause flag set, clock written), music rows with time <= t fed into the MIDAS event ring
// and consumed by 0x1d800 first, then one main-loop iteration 0x1dca7 -> 0x1dca7 (suspended by throwing from the hook at the loop head).
// The main loop is main()'s own loop, so resuming is just calling f_1dca7 again (no guest call chain on the JS stack at a frame boundary).
const enc = a => Array.from(a, x => Number.isFinite(x) ? x : String(x));   // JSON-safe (NaN/Infinity as strings, -0 is lost but never matters for dead/low slots)
export const FW = 512, FH = 256;
const LOOP = 0x1dca7, SENT = 0x1dcb1, TIME = 0x10c7e8, PAUSE = 0x10c7f0;
export function createCore(R, G, rows, FT = 0.04) {   // FT: seconds between pictures (0.04 = the reference grid)
  const SUSP = { susp: true };
  let baseJ, baseBin, K = 0, fed = 0, first = true, surf = [0, 0, 0, 0], onFrame = null;
  const rd32 = R.rd32, wr32 = R.wr32;
  R.H.inp = () => 0; R.H.out = () => {};
  const FA = []; for (const k in G.FN) FA[+k] = G.FN[k]; for (let i = 0; i < FA.length; i++) if (!FA[i]) FA[i] = null;
  R.H.ind = a => { const f = a >= 0 && a < FA.length ? FA[a] : null; if (!f) throw new Error('ind to non-function 0x' + (a >>> 0).toString(16)); f(); };
  R.H.wait = () => wr32(0x10c7f8, (rd32(0x10c7f4) + 1) | 0);   // the harness releases the frame wait loop 0x1d490 at once
  R.H.surf = () => { const d = G.getRegs().ebp; surf = [rd32(d), rd32(d + 4), rd32(d + 8), rd32(d + 16)]; };   // source surface of the final 32 -> 24 bpp blit
  R.H.frame = () => { if (first) { first = false; return; } throw SUSP; };
  const feed = t => {   // = gold.py feed(): rows with time <= t into the ring 0x10c8ac, then 0x1d800 consumes them (clock forced to 500 s: every event is due)
    let n = 0; while (fed + n < rows.length && rows[fed + n][2] <= t) n++;
    for (let i = 0; i < n; i += 128) {
      for (let j = i; j < Math.min(n, i + 128); j++) {
        const [od, row, rt] = rows[fed + j], idx = rd32(0x10d0ac), a = 0x10c8ac + 8 * (idx & 0xff);
        wr32(a, (od << 8) | row); wr32(a + 4, (Math.trunc(rt * 1000) + rd32(0x10d0b4)) | 0); wr32(0x10d0ac, (idx + 1) | 0);
      }
      wr32(0x112a60, 500); wr32(0x112a68, 1193181);
      const r = G.getRegs(), esp = (r.esp - 4) | 0; wr32(esp, SENT); G.setRegs({ ...r, esp }); G.FN[0x1d800]();
      if (G.getRegs().esp !== ((esp + 4) | 0)) throw new Error('feed: esp');
    }
    fed += n;
  };
  const core = {
    get k() { return K; }, get surf() { return surf; },
    setHook(f) { onFrame = f; },
    loadBase(j, bin) {
      baseJ = j; baseBin = bin;
      j.pages.forEach((p, i) => R.m8.set(bin.subarray(i * 4096, i * 4096 + 4096), p));
      R.DSL.v = j.dsl; R.setcw(j.cw);
      const r = j.regs; G.setRegs({ eax: r.EAX | 0, ecx: r.ECX | 0, edx: r.EDX | 0, ebx: r.EBX | 0, esp: r.ESP | 0, ebp: r.EBP | 0, esi: r.ESI | 0, edi: r.EDI | 0 });
      K = 0; fed = 0;
    },
    getState() { return { k: K, fed, surf, regs: G.getRegs(), f: enc(R.f), g: enc(R.g), gh: enc(R.gh), sp: R.S.sp, fsw: R.S.fsw, cw: R.C.cw, ar: R.AR.p, dsl: R.DSL.v, brk: R.getBrk(), mm: Array.from(R.MM), kclk: globalThis.KCLK || 0 }; },
    setState(s) { G.setRegs(s.regs); R.f.set(s.f.map(Number)); R.g.set(s.g.map(Number)); R.gh.set(s.gh.map(Number)); R.S.sp = s.sp; R.S.fsw = s.fsw; R.setcw(s.cw); R.AR.p = s.ar; R.DSL.v = s.dsl; R.setBrk(s.brk); R.MM.set(s.mm); globalThis.KCLK = s.kclk; K = s.k; fed = s.fed; surf = s.surf; },
    // snapshot memory, then a checkpoint (raw = u32 n, n page indexes, n pages of 4 KiB) and its JS-side state
    restore(st, raw) {
      const m = R.m8, LIM = Math.max(0x6000000, (R.DSL.v >>> 0) + 1, (st.dsl >>> 0) + 1); m.fill(0, 0, LIM);   // the heap may have grown past the snapshot (int21/4A)
      baseJ.pages.forEach((p, i) => m.set(baseBin.subarray(i * 4096, i * 4096 + 4096), p));
      if (raw) { const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), n = dv.getUint32(0, true); let o = 4 + n * 4;
        for (let i = 0; i < n; i++, o += 4096) m.set(raw.subarray(o, o + 4096), dv.getUint32(4 + i * 4, true) * 4096); }
      core.setState(st);
    },
    // render frame K (t = K*FT), then K++
    step() {
      const t = K * FT; feed(t);
      R.dv.setFloat64(TIME, t, true); R.m8[PAUSE] = 1;
      first = true; try { G.FN[LOOP](); throw new Error('main loop returned'); } catch (e) { if (e !== SUSP) throw e; }
      if (onFrame) onFrame(K); K++;
    },
    // the 512x256 surface as B,G,R,X bytes (golden format)
    readSurf(out) { const [w, h, p, b] = surf; for (let y = 0; y < h; y++) out.set(R.m8.subarray(b + y * p, b + y * p + w * 4), y * w * 4); return out; },
  };
  return core;
}
