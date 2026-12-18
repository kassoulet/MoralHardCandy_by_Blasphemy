// Part 7 (lysobj.3ds, frames 3105.., t >= 124.14 s): port of the part's frame function 0x295c0 (x87 at 53 bits, CW 0x127f). IN PROGRESS: camera and the meshes' local vertices.
// 0x295c0: dT = t - start, fr = float(dT*35); 0x43590 background (bluebg.png); per object a spin ry(dT*rate + phase) (0x3abc0, 0x32310); 0x36480
//   keyframes; 0x36810 view of the active camera; 0x3b090/0x3b170/0x315f0 light; 0x2fe70 line ramp (0.35, 0.19, 0.041); 0x36250 pass (flat polygons,
//   wire edges with the AA line 0x2ff80); then sprites (0x31030) by event flags and a caption per camera.
// Event handler 0x29500 (music rows): 0x1920 camera index 0; 0x1a20 "camera02" (0x36460) and caption 1; 0x1b20 "camera03" and caption 2;
//   0x1a20/0x1a2a/0x1a2f show three sprites, 0x1b10 hides them.
import {hermite,viewMatrix,localVertices} from './te2rb.js';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};

export const START=124.14, FIRST_FRAME=3105;
const ROW_CAM2=136.94, ROW_CAM3=141.74;   // music rows 0x1a20 and 0x1b20 (re/golden/rows.json)
export class Part7{
  constructor(d){ this.cams=d.cams;
    this.meshes=(d.meshes||[]).map(M=>({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f)),f:new Uint16Array(b64(M.f)),ff:new Uint8Array(b64(M.ff))})); }
  camera(t){ return t>=ROW_CAM3?'Camera03':t>=ROW_CAM2?'Camera02':'Camera01'; }
  // 0x36810: the te2rb camera code (hermite on the active camera's keys, roll = its one 3DS roll key)
  view(k){ const t=k*0.04, fr=f((t-START)*35), c=this.cams[this.camera(t)];
    return viewMatrix(hermite(c.pos,fr,3),hermite(c.tgt,fr,3),f(c.roll)); }
}
