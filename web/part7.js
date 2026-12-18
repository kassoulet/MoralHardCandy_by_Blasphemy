// Part 7 (lysobj.3ds, frames 3105.., t >= 124.14 s): port of the part's frame function 0x295c0 (x87 at 53 bits, CW 0x127f). IN PROGRESS: camera, the meshes' local vertices and node matrices.
// 0x295c0: dT = t - start, fr = float(dT*35); 0x43590 background (bluebg.png); per object a spin ry(dT*rate + phase) (0x3abc0, 0x32310); 0x36480
//   keyframes; 0x36810 view of the active camera; 0x3b090/0x3b170/0x315f0 light; 0x2fe70 line ramp (0.35, 0.19, 0.041); 0x36250 pass (flat polygons,
//   wire edges with the AA line 0x2ff80); then sprites (0x31030) by event flags and a caption per camera.
// Event handler 0x29500 (music rows): 0x1920 camera index 0; 0x1a20 "camera02" (0x36460) and caption 1; 0x1b20 "camera03" and caption 2;
//   0x1a20/0x1a2a/0x1a2f show three sprites, 0x1b10 hides them.
import {hermite,viewMatrix,localVertices,mm} from './te2rb.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
const f=Math.fround;
// 0x3b8b0: quaternion (a, b, c, d) -> 3x3 rows (read from the x87 listing: which products stay in registers and which go through float32)
export function quatMat(a,b,c,d){
  const n=f(((b*b+c*c)+d*d)+a*a), s=n!==0?f(2/n):1;
  const B=b*s, C=f(c*s), D=f(d*s);
  const aB=f(a*B), aC=f(a*C), aD=f(a*D), bB=b*B, bC=b*C, bD=f(b*D), cC=c*C, cD=c*D, dD=f(d*D);
  return [f(1-(cC+dD)), f(bC+aD), f(bD-aC), f(f(bC)-aD), f(1-(bB+dD)), f(cD+aB), f(bD+aC), f(f(cD)-aB), f(1-(f(bB)+f(cC)))];
}
// node matrix of a mesh with one key per track (0x385f0 -> 0x3b8b0 -> 0x3bfa0, then 0x32390: S(scale) * R * T(position)); the load turns the 3DS
// angle-axis key into q = (cos(angle/2), sin(angle/2) * axis in engine order (x, z, y)), each stored as float32
export function nodeMatrix(rot,pos,scl){
  const [ang,x,y,z]=rot, h=ang/2, s=xsin(h), m=quatMat(f(xcos(h)),f(s*x),f(s*z),f(s*y));
  const R=new Float32Array(16); R.set(m.slice(0,3),0); R.set(m.slice(3,6),4); R.set(m.slice(6,9),8); R[15]=1;
  const T=new Float32Array(16); T[0]=T[5]=T[10]=T[15]=1; T[12]=pos[0]; T[13]=pos[2]; T[14]=pos[1];
  const S=new Float32Array(16); S[0]=scl[0]; S[5]=scl[2]; S[10]=scl[1]; S[15]=1;   // scale key (-1 on mirrored meshes)
  return mm(mm(S,R),T);
}
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};

export const START=124.14, FIRST_FRAME=3105, LAST_FRAME=3704;   // last frame measured: the last call of 0x295c0 (hook)
const ROW_CAM2=136.94, ROW_CAM3=141.74;   // music rows 0x1a20 and 0x1b20 (re/golden/rows.json)
// spins set by the init 0x28c70 (doubles at obj+0x70 phase, +0xa8 rate): mesh -> [phase, rate]; angle = float32(dT*rate + phase), ry (0x3abc0)
const SPIN={Cylinder01:[12.3,0.441],Tube07:[43.2,-0.645],Tube16:[74.5,0.346],Tube17:[34.5,-0.576],Tube18:[98.5,-0.234],Tube19:[23.4,0.765],Tube20:[34.4,-0.315]};
const ry=a=>{const s=f(xsin(a)),c=f(xcos(a)),m=new Float32Array(16);m[0]=c;m[2]=-s;m[5]=1;m[8]=s;m[10]=c;m[15]=1;return m;};
export const PROJ=(()=>{const m=new Float32Array(16);m[0]=f(0.6);m[5]=f(1.2);m[10]=m[15]=1;return m;})();   // projection scale of the 3D context
export class Part7{
  constructor(d){ this.cams=d.cams;
    this.meshes=(d.meshes||[]).map(M=>({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f)),node:M.rot?nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f)):null,f:new Uint16Array(b64(M.f)),ff:new Uint8Array(b64(M.ff))})); }
  camera(t){ return t>=ROW_CAM3?'Camera03':t>=ROW_CAM2?'Camera02':'Camera01'; }
  // per mesh: world (spin * node, 0x32390) * (view * projection), the matrix 0x31690 transforms its local vertices with
  matrices(k){ const dT=k*0.04-START, Vp=mm(this.view(k),PROJ);
    return this.meshes.map(m=>{ const sp=SPIN[m.name]; const W=sp?mm(ry(f(sp[1]*dT+sp[0])),m.node):m.node; return mm(W,Vp); }); }
  // 0x36810: the te2rb camera code (hermite on the active camera's keys, roll = its one 3DS roll key)
  view(k){ const t=k*0.04, fr=f((t-START)*35), c=this.cams[this.camera(t)];
    return viewMatrix(hermite(c.pos,fr,3),hermite(c.tgt,fr,3),f(c.roll)); }
}
