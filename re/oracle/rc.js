// rc.js - frames of the whole-program static recompile of CANDYD.EXE (recompile/worker.js), for main.js.
// Frame k = the original's surface at demo time k*0.04 s (re/gold.py schedule: 25 fps, stepped from the boot snapshot): t -> k = floor(t/0.04).
// A frame can only be computed by stepping from a checkpoint (every CK frames), so W workers compute consecutive segments of CK frames in parallel
// (one is too slow for real time on the heavy 3D parts); frames are kept until shown.
export function createRC(onReady) {
  const W = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
  const ws = [], frames = new Map(), img = new ImageData(512, 256), done = new Set();
  let N = 0, CK = 100, nready = 0, pk = 0, shown = -1, got = 0;
  const plan = () => {   // segments the playhead needs: its own and the next W-1
    const s0 = Math.floor(pk / CK), need = [];
    for (let s = s0; s < s0 + W && s * CK < N; s++) need.push(s);
    for (const k of frames.keys()) if (k < pk - 2 || k >= (s0 + W) * CK) frames.delete(k);
    for (const s of [...done]) if (!need.includes(s) || !frames.has(Math.max(pk, s * CK))) done.delete(s);   // dropped frames (seek back) are computed again
    for (const w of ws) if (w.seg >= 0 && !need.includes(w.seg)) { w.seg = -1; w.next = -1; w.post({ seg: -1 }); }
    const busy = new Set(ws.filter(w => w.seg >= 0).map(w => w.seg));
    for (const s of need) { if (busy.has(s) || done.has(s)) continue;
      const w = ws.find(x => x.ready && x.seg < 0 && x.next === s) || ws.find(x => x.ready && x.seg < 0); if (!w) break;   // prefer the worker that just finished s-1 (no restore)
      w.seg = s; busy.add(s); w.post({ seg: s }); }
  };
  for (let i = 0; i < W; i++) {
    const w = { ready: false, seg: -1, next: -1, wk: new Worker('recompile/worker.js', { type: 'module' }) }; w.post = m => w.wk.postMessage(m);
    w.wk.onerror = e => console.error('recompile worker', e);
    w.wk.onmessage = e => { const m = e.data;
      if (m.ready) { w.ready = true; N = m.n; CK = m.ck; if (++nready === 1) onReady && onReady(N); plan(); return; }
      if (m.done !== undefined) { if (w.seg === m.done) { done.add(m.done); w.seg = -1; w.next = m.done + 1; } plan(); return; }
      got++; const s0 = Math.floor(pk / CK); if (m.k >= pk - 2 && m.k < (s0 + W) * CK) frames.set(m.k, m.f); };
    ws.push(w);
  }
  return {
    get ready() { return nready > 0; }, get n() { return N; }, get got() { return got; }, get workers() { return W; },
    frameOf: t => Math.max(0, Math.min(N - 1, Math.floor(t / 0.04 + 1e-9))),
    // ImageData of frame k (RGBA) or null while it is being computed
    image(k) { if (k !== pk) { pk = k; plan(); }
      const f = frames.get(k); if (!f) return null;
      if (shown !== k) { const d = img.data; for (let i = 0; i < 512 * 256 * 4; i += 4) { d[i] = f[i + 2]; d[i + 1] = f[i + 1]; d[i + 2] = f[i]; d[i + 3] = 255; } shown = k; } return img; },
  };
}
