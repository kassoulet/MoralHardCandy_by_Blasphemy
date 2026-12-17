// Part 4 (frames 1881-2308, 75.24-92.32 s): ringe.3ds, two tubes (Tube02 768 vertices / 1536 faces, Tube01 1900 / 3800) as flat polygons over y-files.png.
// Port of the part's frame function 0x1e120 (x87 at 53 bits, CW 0x127f). IN PROGRESS: only the camera is ported so far (not used by the player yet).
// 0x1e120: fr = float((t - start)*25); 0x43590 background copy; 0x36480 keyframes (both tubes: one key each, world = scale 0.6456 then node position);
// 0x36810 view = the te2rb camera code (hermite 0x379d0 on the Camera01 keys, roll 0); light vector from normCols(view); 0x347e0 light index of Tube02
// per frame; 0x36250 pass: Tube02 faces with span 0x83417 (dst/2 + colour/2), Tube01 faces with 0x83301 (saturated add).
import {hermite,viewMatrix} from './te2rb.js';
export const START=75.2, FIRST_FRAME=1881, LAST_FRAME=2308;
export class Part4{
  constructor(d){ this.cam=d.cam; }
  frame(t){ return Math.fround((t-START)*25); }
  view(t){ const fr=this.frame(t); return viewMatrix(hermite(this.cam.pos,fr,3),hermite(this.cam.tgt,fr,3),0); }
}
