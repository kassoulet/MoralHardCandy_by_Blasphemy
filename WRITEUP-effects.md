# moral hard candy - the effects

Blasphemy (feat. MD[tpolm]), Summer Encounter 1999. Music: `7kingsi2.xm` (51 orders, 259.7 s). Engine: "vicky's softrender engine" by Kaspar Daugaard (software rasteriser with flat/gouraud/textured/perspective modes, s-buffer, z-buffer, 8 and 32 bpp textures, blending filters), a 3DS loader with keyframes and a material manager, libpng 1.0.2 and a JPEG decoder for the 59 PNG and 6 JPEG textures. Everything is in `CANDY.DAT` (85 files, bytes XOR 0x2a: see `re/extract_dat.py`).

## Format of the show
* It renders at **512x256** (2:1) and the DOS build centres that in a 640x480 24 bpp mode, so the intended picture has black bars. The player shows it letterboxed in 4:3.
* 14 parts, switched by **music row** (`order<<8|row`), see WRITEUP-asm.md. Each part is a C++ class with a constructor that loads its own textures and 3DS scene (so the loading screen counts parts), a start/end hook, a render(t) and an event hook for the music.
* Part table (positions from the EXE, times computed from the XM; `web/assets/parts.json`) and the DAT files each part's code names (`re/partmap.py`, `web/assets/partfiles.json`):

| # | music position | time | what you see | files it loads |
|---|---|---|---|---|
| 1 | 0x0000-0x0409 | 0-26.5 s | dark screen, three grey group logos fading in over vertical streaks | graybg, mhcbox, logo2 |
| 2 | 0x0409-0x0b00 | 26.5-56 s | orange fly-through with a thin black frame, bright light sweeps | kasser, dna, offrun, te2rb.3ds |
| 3 | 0x0b00-0x0f00 | 56-75.2 s | flying over blue glass hexagon prisms | biku2, sekskant, cirkmat, knap1-4, bikube2.3ds |
| 4 | 0x0f00-0x1202 | 75.2-92.3 s | yellow/black rings, a tunnel of arcs | y-files, ringe.3ds |
| 5 | 0x1202-0x1600 | 92.3-112.9 s | grey harbour photo with a field of blue shards, "take me away" | havn2, takeaway, boxpipe2.3ds |
| 6 | 0x1600-0x1800 | 112.9-124.1 s | orange background, a ring of glowing particles, circles | handfun2, flare1, ring23 |
| 7 | 0x1800-0x1d00 | 124.1-148.1 s | glass tube in an orange tunnel, "md - jaakko manninen" credit | bluebg, streger, stregerl, circlex, md, byter, slyde, lysobj.3ds |
| 8 | 0x1d00-0x1e00 | 148.1-154.5 s | photo of a walking child, big "walking" caption | kage.jpg, magnet, patt, manboy, walking, flares.3ds |
| 9 | 0x1e00-0x2010 | 154.5-165.7 s | spiky yellow translucent object on a dark circuit-board background | vly4, valser, spiff1.3ds, 4xbold.3ds |
| 10 | 0x2010-0x2400 | 165.7-184.9 s | white hexagonal frame with striped border, orange light rays | babs2b, sugarlov, belien, cirkel1-4, volum.3ds |
| 11 | 0x2400-0x2500 | 184.9-191.3 s | rotating gold logo mark in a dotted-ring tunnel (grey industrial photo behind) | industr1.jpg, skriver1, belien, bluedot, sortcirk, cigar.3ds, flarec |
| 12 | 0x2500-0x2910 | 191.3-212.1 s | glowing blue-white sphere with a scrolling greetings text ("we would like to say hello to ...") | inout.jpg, hulstrim, ioright, drugpush, kaspar2, glowsph.3ds |
| 13 | 0x2910-0x2c00 | 212.1-224.9 s | glowing green sphere and black spiky star sprites (the `snefnug` textures) over orange | orange, flarec, snefnug1-4 |
| 14 | 0x2c00-0x3200 | 224.9-254.7 s | orange cloth/torso with the "blasphemy - so like candy" logo, fading out over streaked checkers | scrollbg, checkers, blogo1, boxphere.3ds |

(The descriptions come from the frames captured under emulation; the "files" column is a static string-reference scan of each part's own functions, not a trace of what is drawn, so a file listed may be used by the neighbouring part sharing a function.)

## Look
Two things give the demo its look. First, almost every part is a **3DS scene played with its keyframes** (camera path, object position/rotation/scale tracks) drawn translucent: glass hexagons, tubes, shards, a spiky ball. The renderer blends 32 bpp surfaces with the MMX alpha routine (WRITEUP-asm.md). Second, **photographic textures** (the 1024-ish JPEGs and the 512x256 PNGs) are used as backgrounds and as environment maps and are drawn through horizontal-line distortion and cross-fades, the "video noise" strips visible on the harbour and walking parts.

## How the port stands (what is exact, what is not)
Current numbers are in the README's exactness table; in short (2026-12-19, Session 28, cut over):
* Since 2026-12-25 the player shows 50 pictures a second: all 15,961 equal the reference at that rate (README). The numbers below are from the 25 a second before that.
* The player runs only the readable JavaScript port, one module per part (`web/part0.js` ... `web/part14.js`, shared rasterizers in `web/raster.js`). Every frame 0-6368 of the 25 fps grid is bit-exact against the reference: 6369/6369 (`tools/portvsrc.mjs`, per part over its full range).
* The reference is a static recompile of the whole program, itself bit-exact against the original under emulation on all 6369 frames (real x87 control word 0x127f). It is no longer shipped: it stays offline (`re/rc/`, `re/oracle/recompile/`) to diff the port against and to read intermediate values with hooks.
* Not everything is derived from the files: some parts still use tables and images read from the original's memory (three backgrounds decoded by the demo's own JPEG code, part 10's textures, part 12's font, the curve tables of parts 6 and 13), and a few values are observed by hook rather than transcribed. The README lists them part by part.
* The music is the original XM through libopenmpt, not the demo's MIDAS player; never compared by ear.

## Part 1 (title), decoded and ported bit-exact
Layers, in order, on a 512x256 surface: graybg.png; the column streaks (each column's byte v[x] multiplies the background, `dst*v>>8`, v = clamp(255*(0.1 * sum of five sin/cos terms of x and time + (min(0.01491 t,3) - 0.3)))); the logo2 sprite faded in from 2 s (opacity min(1,(t-2)*0.03822)*0.3, applied through a 256x256 blend table); the mhcbox frame on top. The JS port (`web/part0.js`) matches 132 of 133 stepped golden frames byte for byte and the last differs by 1 in 246 bytes.

## te2rb frame anatomy (part 2, ported)
A te2rb frame is six or seven translucent sprite layers (large orange gradients scaled and moved over time), a black frame, white wire lines (the Tube03 edges projected through the animated camera) and flashing scan bars at the top and bottom. The engine never calls its triangle fill for this part, so the port is a sprite compositor plus a line drawer.

## Part 13: the flare sphere, its feedback and the snow
Twenty rings of points on a sphere (fewer points on the small rings near the poles), each point pushed around by three sine waves in its own coordinates, normalised and scaled by a pulse that the music kicks (`0.5^((t - t_kick)*k)`). The points are projected into a **256x128 view** (half resolution) and each becomes a flare sprite (`flarec`), stretched by its depth and added with saturation. Then comes the trick that makes the trails: a **zoom feedback in place** on that half-size view. A 17x9 grid of 8.8 fixed-point offsets, all pointing at the sphere's centre and scaled by the pulse, is interpolated over 16x16 blocks; every pixel takes a bilinear sample (1/8-pixel weights from a 256-byte table, two colour channels packed into one 64-bit integer so a single x87 multiply-add handles them, rounded by adding 1.5*2^60) and keeps 7/8 of it plus 1/8 of the old pixel. The blocks are walked outwards from the centre in four quadrants so that each block only reads pixels not yet rewritten. The view is then doubled to 512x256 (in-between pixels and rows are averages), `orange.png` is added through its palette, each ring gets a closed anti-aliased cardinal curve through its points (part 6's curve, intensity from 1/z^3), and 70 snowflakes fall: each has a start time, speed and sprite from the C library `rand`, and respawns above the screen when it leaves the bottom, so the port replays them from the part's start. The end is a flash: a 512-entry row of five sines, raised as the flash ramps up, added twice to the even rows and once to the odd ones (two views of the same screen, one with double pitch).

## Part 14: the bent box and the fade
The background is `scrollbg` (128x128) blown up four times and scrolled, with six columns of the `checkers` sprite scrolling at different speeds and opacities (0.1 to 0.5, through the engine's 256x256 blend table). The 3D object is `boxphere.3ds`, a rounded box of 2352 faces drawn flat with the half-add span (back faces too), and it is **bent by ten "bones"**: ten directions, each the vector (-1, 0, 0) turned by a time-dependent rotation, and every vertex moves by 100 * (0.5 + 0.5 * n.d)^32 along each direction d, where n is the vertex normal the loader computed. The high power makes each bone pull only the vertices that face it, so the box sprouts ten moving bulges. The lighting still uses the normals of the unbent box. The logo fades in after two seconds, and from 234.74 s the whole picture fades out through a five-sine alpha row (`dst*alpha >> 8`), the same wave as the flashes of parts 11 and 13 used as a darkening mask.
