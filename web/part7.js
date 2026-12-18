// Part 7 (lysobj.3ds, frames 3105.., t >= 124.14 s): port of the part's frame function 0x295c0 (x87 at 53 bits, CW 0x127f). IN PROGRESS: camera and the meshes' local vertices.
// 0x295c0: dT = t - start, fr = float(dT*35); 0x43590 background (bluebg.png); per object a spin ry(dT*rate + phase) (0x3abc0, 0x32310); 0x36480
//   keyframes; 0x36810 view of the active camera; 0x3b090/0x3b170/0x315f0 light; 0x2fe70 line ramp (0.35, 0.19, 0.041); 0x36250 pass (flat polygons,
//   wire edges with the AA line 0x2ff80); then sprites (0x31030) by event flags and a caption per camera.
// Event handler 0x29500 (music rows): 0x1920 camera index 0; 0x1a20 "camera02" (0x36460) and caption 1; 0x1b20 "camera03" and caption 2;
//   0x1a20/0x1a2a/0x1a2f show three sprites, 0x1b10 hides them.
import {hermite,viewMatrix,mm} from './te2rb.js';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
const AX=[0,2,1];   // 3DS (x, y, z) -> engine (x, z, y), rows and columns of the mesh matrix too (table 0x107968)
// 0x315f0: p*M with the y product stored as float32 first
export const xf315=(x,y,z,M,o,k)=>{ for(let j=0;j<3;j++) o[k+j]=((x*M[j]+f(y*M[4+j]))+z*M[8+j])+M[12+j]; };
// Load-time local vertices (0x34ee0..0x350d4): from the 0x4160 mesh matrix R|t, inv = T(-t) * R^T * S(1/diag(R R^T)) (float32 products, mm),
// then every 3DS vertex (axis-swapped) through 0x315f0 with inv.
export function localVertices(V,m){
  const R=mid(); for(let i=0;i<3;i++) for(let j=0;j<3;j++) R[4*i+j]=m[3*AX[i]+AX[j]];
  const RT=mid(); for(let i=0;i<3;i++) for(let j=0;j<3;j++) RT[4*i+j]=R[4*j+i];
  const P=mm(R,RT), S=mid(); S[0]=f(1/P[0]); S[5]=f(1/P[5]); S[10]=f(1/P[10]);
  const T=mid(); T[12]=-m[9+AX[0]]; T[13]=-m[9+AX[1]]; T[14]=-m[9+AX[2]];
  const inv=mm(mm(T,RT),S), n=V.length/3, o=new Float32Array(V.length);
  for(let i=0;i<n;i++) xf315(V[3*i+AX[0]],V[3*i+AX[1]],V[3*i+AX[2]],inv,o,3*i);
  return o;
}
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
