# moral hard candy (Blasphemy, Summer Encounter 1999) - web port (readable JS port in progress, recompile for the rest)

> **Work in progress:** the player shows the readable JavaScript port for 0-124.16 s (parts 1-6, bit-exact) and still runs a *mechanical translation* of the original machine code (static recompile, one JS line per x86 instruction) for the rest, which is not a real port. The recompile will stay in `re/` only as a reference once every part is ported.

Original: `CANDYD.EXE` (DOS) / `CANDYW.EXE` (Windows), `CANDY.DAT`, `7KINGSI2.XM` (patched release: see `PATCH.TXT`). Canonical for the RE: the DOS build (PMODE/W, Watcom C++, MIDAS, VESA, PIT clock).

## Player
`cd web && python3 -m http.server 8000`. 4:3 (the demo's 512x256 picture letterboxed in 512x384, shown at an integer scale without resampling), play/pause (`p`/space), seek (slider, arrows, Home), fullscreen (`f`).
Pictures are computed live, none is stored: frame k = floor(t/0.04) of the original's 25 fps grid. **Readable JS port** (checkbox, default) for parts 1-7 (frames 0-3704, 0-148.2 s): `part0.js`, `te2rb.js` + `te2rbfx.js` + `raster.js`, `part3.js`, `part4.js`, `part5.js`, `part6.js`, `part7.js`; the **static recompile** (`web/rc.js` + `web/recompile/`, 1-4 Web Workers from checkpoints) for the parts not ported yet (from 148.2 s). The 0.2 s golden webp frames of earlier versions are gone.
`node tools/fftest.mjs DIR [T1,T2..]` (snap Firefox, WebDriver BiDi): seek to each T, compare the canvas with the reference frame (DIR = `re/gold.py` output or `tools/rcframes.mjs` output), then play/pause. `tools/uitest.mjs` needs Chrome (not on this machine, not run).

## What is exact and what is not (honest section)
References: the original code under Unicorn (`re/gold.py`, real x87 control word 0x127f, frame k at t=k*0.04, flip-locked) and the whole-program recompile, which is bit-exact against it on all 6369 frames; the port is compared with the recompile's frames (`node tools/rcframes.mjs OUT 0,1,..,18` then `node tools/portvsrc.mjs OUT PART K0 K1`).

| Part | Status |
|---|---|
| **Whole demo, static recompile** (`re/rc/`: `x86js.py` x86 -> JS, `js/x86rt.mjs` x87 model + `libm.mjs`; output `js/mhc.gen.mjs`, never edited by hand; web build `web/recompile/`) | **bit-exact against the original under Unicorn on all 6369 frames** (0 differing bytes of the 512x256 surface, 0-6368; full guest memory identical at 8 checkpoints). Mechanical translation: shipped only as the fallback for the parts not ported yet. |
| Part 1 in JS (`web/part0.js`, frames 0-663, t<=26.52) | **664/664 frames exact** vs the recompile (`node tools/portvsrc.mjs RC part0 0 663`), 2.9 ms/frame in node. Not traced: why the 1-pixel border stays black. |
| Part 2 te2rb in JS (`web/te2rb.js`, `web/te2rbfx.js`, `web/raster.js`; frames 664-1400, t=26.56..56.0) | **737/737 frames exact** vs the recompile, each frame drawn over the previous one as the original does (`node tools/portvsrc.mjs RC te2rb 664 1400`), 7.5-8.5 ms/frame in node; **736/736** when every frame is drawn after a seek with one warm-up frame from black (`COLD=1`, frames 665-1400). The geometry follows the x87 code at the real 53-bit precision (floats rounded only at the original's stores); sin/cos/atan2 are the correctly rounded `web/libm.mjs` (what glibc gives under the emulator). One constant read from the original rather than derived: the tube node matrix noise term -5.0065154e-8. |
| Rasterizers (`web/raster.js`: flat 0x3fd50, textured 0x40660, stretch 0x2f8e0) | readable ports, **0 differences** against the instruction-level recompiles of these routines (`re/oracle/*_gen.js`, offline) over 1.65 M span calls: every polygon of 74 part-2 and 20 part-3 frames, 6000 random polygons, 2001 stretch cases (`node tools/rastertest.mjs`). |
| Part 3 in JS (`web/part3.js` + `raster.js`; frames 1401-1880, t=56.04..75.2) | **480/480 frames exact** vs the recompile (`node tools/portvsrc.mjs RC part3 1401 1880`), 14.5 ms/frame in node averaged over the part (26.8 averaged over frames 1401-1420 alone, a separate run; cost per seek not measured). Object state also checked against the original's own fields through a hook on 0x2af00: 480/480 identical. |
| Part 4 in JS (`web/part4.js`; frames 1881-2309, t=75.24..92.36) | **428/428 frames exact** (1881-2308; frame 2309 also exact, 1/1) vs the recompile (`node tools/portvsrc.mjs RC part4 1881 2308`), 9.2 ms/frame in node. Engine-space vertices derived from the 3DS file at load (the route found in part 7, `te2rb.js localVertices`; re-run 2026-12-18: 429/429 exact, 1881-2309). Read from the original's memory instead of derived: Tube02's colour table. Span 0x83417 is checked only through these frames (colour 0). |
| Part 5 in JS (`web/part5.js`; frames 2310-2824, t=92.4..112.96) | **514/514 frames exact** vs the recompile (`node tools/portvsrc.mjs RC part5 2310 2823`; frame 2824 also exact, 1/1), 17.5 ms/frame in node. Read from the original's memory instead of derived: Box05's engine-space vertices, the float noise of its node rotation, its colour table. |
| Part 6 in JS (`web/part6.js`; frames 2825-3104, t=113.0..124.16) | **280/280 frames exact** vs the recompile (`node tools/portvsrc.mjs RC part6 2825 3104`), 5.7 ms/frame in node. Read from the original's memory: the curve's weight/colour and basis tables (built at start-up), the rand seed and the tile grid at the part's start (the seed results from every earlier rand call; not derived). |
| Part 7 in JS (`web/part7.js`; frames 3105-3704, t=124.2..148.2) | **600/600 frames exact** vs the recompile (`node tools/portvsrc.mjs RC part7 3105 3704`), 10.5 ms/frame in node. Derived from lysobj.3ds: cameras, node matrices (scale x rotation x position), mesh-local vertices, spins, light index, crease-line masks (0.5 rad), tube15's flipped winding. **Read from the original's memory** (frame 3105, said as such in `re/p7_export.py`): the 4 colour tables (their builder is not traced), their per-mesh assignment (observed), and the six sprites the init composes from streger/stregerl/circlex/md/byter/slyde (run-length images, decoded by the hook). Background = bluebg.png. Event times are the music rows of `re/golden/rows.json`. Headless Firefox: `tools/fftest.mjs` 0 px diff at 125.0, 132.5, 137.0, 138.5, 140.2, 141.8, 146.0, 148.0 s. |
| Parts 8-14 (frames 3705-6368) | no readable port yet; the player shows the recompile. |
| Old harness goldens (`re/harness.py`, 0.2 s, CW=0) | **not the real run**: the snapshot was restored without FPU state, so the x87 ran at 24 bits. `tools/te2rbfull.mjs`, `p3full.mjs`, `part0test.mjs` still compare against them (measured: part 2 now differs on 147/147 of its 0.2 s frames, as expected since it follows the real precision; the part-3 harness tools were removed). |
| `CANDY.DAT` container (`re/extract_dat.py`) | **exact**: 85 files extracted (59 PNG, 6 JPEG, 14 3DS, font) |
| Unpacking of `CANDYD.EXE` (`re/unpack_*.py`) | **exact** (the stub's own loader run under Unicorn) |
| Part table (14 parts) | positions read from the EXE; times derived from the XM; files from a static string scan (`re/partmap.py`) |
| Music | the original XM through libopenmpt (not MIDAS/BASS): same notes, not bit-exact mixing; never compared by ear against the original |
| Chrome | not tested (no Chrome on this machine); Firefox headless only |

## Sync note
Parts are switched by **music-position events** (order<<8|row from MIDAS), within-part animation uses the PIT-derived demo time (double `[0x10c7e8]`). Seek = set the module position and demo time together.

See `re/NOTES.md` (running log), `WRITEUP-asm.md`, `WRITEUP-effects.md`.


## Seek
Part 3: the object state is replayed from the part's first frame (no geometry), the picture is a function of it. Parts 1-2: frame k is a function of k alone, except that part 2 never clears its target (a pixel in a rare crack between dome polygons keeps the previous frame's value): the player draws frame k over k-1 and, after a seek, renders one warm-up frame first (exact on all part-2 frames, see the table). The recompile seeks from checkpoints every 100 frames.

## Size note
`web/recompile/` is 38 MB (generated code 5.9 MB, boot snapshot 5 MB, 63 checkpoints as page deltas 26 MB); it goes away part by part as the readable port replaces it.
