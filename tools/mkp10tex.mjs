// node tools/mkp10tex.mjs TEX.json : part 10's textures (read from the original's memory by tools/hk_p10tex.mjs) -> web/assets/part10_tex.json + part10_tex.bin (deflated)
// One entry per material: w, h, mask, the port mesh indices using it, and 256*h dwords from the pixel pointer (the drawer 0x83540 reads rows
// with a 256-texel stride whatever the width, so a narrower texture's rows include the memory that follows its pixels).
import fs from 'fs'; import zlib from 'zlib';
const T = JSON.parse(fs.readFileSync(process.argv[2])), mats = new Map();
for (const [mi, t] of Object.entries(T)) { if (!mats.has(t.ptr)) mats.set(t.ptr, { w: t.w, h: t.h, mask: t.mask, meshes: [], d: Buffer.from(t.d, 'base64') }); mats.get(t.ptr).meshes.push(+mi); }
let off = 0; const list = [], bufs = [];
for (const m of mats.values()) { const n = 256 * m.h; list.push({ w: m.w, h: m.h, mask: m.mask, meshes: m.meshes, off, n }); bufs.push(m.d.subarray(0, 4 * n)); off += n; }
fs.writeFileSync('web/assets/part10_tex.json', JSON.stringify(list));
fs.writeFileSync('web/assets/part10_tex.bin', zlib.deflateSync(Buffer.concat(bufs), { level: 9 }));
console.log(list.length, 'materials,', off * 4, 'bytes raw');
