// Part 10 (part object 9, vtable 0x106d94: init 0x278b0, render 0x27cf0, event 0x284b0; frames 4145.., t >= 165.74 s): volum.3ds, a camera flight
// through a textured tunnel with glowing pipes. IN PROGRESS (not in the player): camera and per-mesh matrices only.
// Render 0x27cf0: dT = t - start, fr = float(dT*35); 0x36480 keyframes; 0x36810 view of camera03 (chosen by the init); light (0, 0, 1) through
//   0x3b090/0x3b170/0x315f0 of the view; then two 0x36250 passes into a 512x256 render context of class 0x3c0a0 (object +0x48), not the
//   usual 3D context: pass 1 with every mesh but Loft05 (0x35fd0/0x31fe0 mesh flag +0x10, context byte +0x428 = 1), pass 2 Loft05 alone
//   (+0x428 = 0); then a 256-entry gradient palette (0x43770/0x43880) into the context (+0x24), +0x424 = 4.0, 0x3d520 with span fn 0x71020
//   and 0x3e6f0 onto the surface; then 2D sprites (cirkel*, babs2b/sugarlov/belien, flotnavn captions) driven by the event flags.
import {hermite,viewMatrix,localVertices,mm,xform,faceOf} from './te2rb.js';
import {normals,lightIdx} from './part3.js';
import {nodeMatrix} from './part7.js';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
export const START=165.74, FIRST_FRAME=4145, LAST_FRAME=4623;   // parts.json: 165.74..184.94 s; a hook saw 0x27cf0 called on every frame 4145-4623
// projection of the 3D pass: diag(2/a, 2/b) with (a, b) = (1.8181818, 0.9090909), the two floats the init passes to 0x36160 (scene +0x24/+0x28), read in 0x36250
export const PROJ=(()=>{const m=new Float32Array(16);m[0]=f(2/f(1.8181818));m[5]=f(2/f(0.9090909));m[10]=m[15]=1;return m;})();
// event rows (handler 0x284b0, times from the rows the hook saw): 0x2110 sets the scroll sprite flag +0x20 (time +0x24) and, with 0x2210/0x2300/0x2310/
// 0x2320/0x2330, the effect flag +0x2c (time +0x30); 0x2210 clears +0x20
const ROW_SCROLL=170.54, ROW_SCROLL_END=175.34, ROWS_FX=[170.54,175.34,178.54,180.14,181.74,183.34];
const DEPTHK=f(4096/7000), TWO=/^(yver|yverarm0[1-5]|Loft05)$/;
function normCols(M){const S=new Float32Array(16);S[15]=1; for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
export class Part10{
  constructor(d){
    this.cam=d.cam;
    this.meshes=d.meshes.map(M=>({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f),(M.pivot[0]||M.pivot[1]||M.pivot[2])?M.pivot.map(f):null),f:new Uint16Array(b64(M.f)),
      node:nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f)),uv:M.uv?new Float32Array(b64(M.uv)):null}));   // one key per track in volum.3ds: static node matrices
    // local vertices: te2rb localVertices with the keyframer pivot (nonzero on vægge01..03, wall2_01..05)
    // light index per face: local normals turned by normCols(node), fixed light (1, 0, 0) set by the init (0x366d0); the render's 0x315f0 light is not passed on
    for(const m of this.meshes){ const R=Float32Array.from(m.node); R[12]=R[13]=R[14]=0; m.li=lightIdx(xform(normals(m.local,m.f),normCols(R)),[1,0,0]); }
  }
  // 0x36810: the te2rb camera code on Camera03 (hermite on position, target and roll keys; the roll track has 3 keys)
  view(k){ const fr=f((k*0.04-START)*35), c=this.cam; return viewMatrix(hermite(c.pos,fr,3),hermite(c.tgt,fr,3),hermite(c.roll,fr,1)[0]); }
  // per mesh: node * (view * projection), the matrix 0x31690 transforms its local vertices with
  matrices(k){ const Vp=mm(this.view(k),PROJ); return this.meshes.map(m=>mm(m.node,Vp)); }
  // 2D layer after the 3D (render 0x27f73..): the 1024x256 sprite [obj+0x1c] at x = trunc((t - t_2110)*35 - 512), y = 0, opacity 1 (0x31030) while +0x20;
  // the sine-table effect (0x43370 views + 0x2fdb0) while +0x2c and f((t - t_row)*1.2) < 1. The four cirkel sprites (+0x38.., opacity by the counter +0x50)
  // and the sprites +0x70/+0x74 are never drawn in this run (their gates +0x54/+0x84 stay 0 or out of range: no 0x31030 call seen by the hook over 4145-4623).
  overlay(k){ const t=k*0.04, out=[];
    if(t>=ROW_SCROLL&&t<ROW_SCROLL_END) out.push({spr:'1c',x:Math.trunc((t-ROW_SCROLL)*35+-512),y:0});
    let tr=null; for(const r of ROWS_FX) if(t>=r) tr=r;
    if(tr!==null&&f((t-tr)*1.2)<1) out.push({fx:tr});
    return out; }
  // the face items of the two 0x36250 passes into the 0x3c0a0 context: pass 0 = every mesh but Loft05 (items drawn by 0x3c2d0), pass 1 = Loft05 alone
  // (items drawn by 0x3d790). te2rb face code (cull/clip/project, u/z v/z 1/z with v' = 1 - v), depth bucket scale 4096/7000 (0x36190(7000)); back faces
  // are kept, flagged (item +0x30), on the meshes the init passes to 0x322f0(1) (yver, yverarm01..05, Loft05) and dropped elsewhere; items are drawn
  // front to back (bucket 4095 first; within a bucket the last queued first).
  // Checked against the original's 0x3c2d0/0x3d790 calls on 4145-4623: the item lists are equal (values and order) on 479/479 frames.
  items(k){ const Ms=this.matrices(k), out=[[],[]];
    this.meshes.forEach((m,mi)=>{ const pass=m.name==='Loft05'?1:0, two=TWO.test(m.name), C=xform(m.local,Ms[mi]), uv=m.uv, q=out[pass];
      for(let j=0;j<m.f.length/3;j++){
        const P=[0,1,2].map(i=>{const a=m.f[3*j+i];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:uv?[uv[2*a],f(1-uv[2*a+1])]:[0,0],fl:0};});
        const r=faceOf(P,true,0,DEPTHK,true); if(!r||r.idx<0||r.idx>=4096||(r.back&&!two)) continue;
        q.push({idx:r.idx,n:q.length,mi,j,vs:r.vs,back:r.back,li:m.li[j]}); } });
    for(const q of out) q.sort((a,b)=>b.idx-a.idx||b.n-a.n);
    return out; }
}
