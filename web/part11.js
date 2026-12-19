// Part 11 (part object 10, vtable 0x106d64: init 0x26b50, render 0x26ec0, event 0x27740; frames 4625.., t >= 184.94 s): cigar.3ds, Box01 drawn
// as flat polygons with anti-aliased wire edges, plus a flare sprite on each of its vertices (object +0x44 of class 0x26970, drawer 0x26940).
// IN PROGRESS: camera and mesh matrices.
import {hermite,viewMatrix,localVertices,mm,xform,faceOf} from './te2rb.js';
import {nodeMatrix,prepare} from './part7.js';
import {normals,lightIdx} from './part3.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
export const START=184.94, FIRST_FRAME=4625, LAST_FRAME=4784;
// projection of the 3D pass: diag(2/a, 2/b) with (a, b) = (3.3333333, 1.6666666), the floats the init passes to 0x36160
export const PROJ=(()=>{const m=new Float32Array(16);m[0]=f(2/f(3.3333333));m[5]=f(2/f(1.6666666));m[10]=m[15]=1;return m;})();
const DEPTHK=f(4096/20000);   // far distance 20000 (init: 0x36190 with 20000.0)
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;}, sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const rz=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;};   // 0x3ac60 (assumed z rotation)
function normCols(M){const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
export class Part11{
  constructor(d){
    this.cam=d.cam;
    this.meshes=d.meshes.map(M=>({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f)),f:new Uint16Array(b64(M.f)),node:nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f))})).map(prepare);
  }
  // 0x36810: the te2rb camera code on Camera01, fr = float32(dT*45)
  view(k){ const fr=f((k*0.04-START)*45), c=this.cam; return viewMatrix(hermite(c.pos,fr,3),hermite(c.tgt,fr,3),hermite(c.roll,fr,1)[0]); }
  light(k,o=0){ const N=normCols(this.view(k)), A=rx(0.7), B=rz(f(0.322)); const M=[mm(mm(N,A),B),mm(mm(N,B),A),mm(N,mm(A,B)),mm(mm(A,B),N)][o]; return [M[2],M[6],M[10]]; }
  items(k){ const Ms=this.matrices(k), q=[];
    this.meshes.forEach((m,mi)=>{ const C=xform(m.local,Ms[mi]);
      for(let j=0;j<m.f.length/3;j++){
        const P=[0,1,2].map(i=>{const a=m.f[3*j+i];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:null,fl:0};});
        const r=faceOf(P,false,m.edges[j],DEPTHK,true); if(r&&r.idx>=0&&r.idx<4096) q.push({idx:r.idx,n:q.length,mi,j,vs:r.vs,fl:r.fl,back:r.back}); } });
    return q; }   // drawn in face order: the hook sees the items in increasing face index (no depth-bucket order in this part)
  // flares (object +0x44, class 0x26970, method 0x26a40 run by the scene walk): Box01's vertices through the mesh stages, then for every vertex with
  // z > 10 (double 0x102051) an item 0x26940 at its screen point, size f(100/z) (100 = the constructor's argument), drawn by 0x2fdb0 after the faces
  flares(k){ const C=xform(this.meshes[0].local,this.matrices(k)[0]), out=[];
    for(let i=0;i<C.length/3;i++){ const z=C[3*i+2]; if(!(z>10)) continue; const iz=1/z;
      out.push(f((256*C[3*i])*iz+255.5),f(127.5-(128*C[3*i+1])*iz),f(f(100)/z)); }
    return out; }
  lightIdx(k,o=0){ const L=this.light(k,o); return this.meshes.map(m=>{ const R=Float32Array.from(m.node); R[12]=R[13]=R[14]=0; return lightIdx(xform(normals(m.local,m.f),normCols(R)),L); }); }
  matrices(k){ const Vp=mm(this.view(k),PROJ); return this.meshes.map(m=>mm(m.node,Vp)); }
}
