// Part 9 (part object 8, vtable 0x106ca4; frames 3865-4144, t = 154.54..165.74 s): spiff1.3ds, a spiky geosphere morphing towards a sphere
// (GeoSphere0) around a static inner mesh, camera kicked on every 16th music row. Frame function 0x22cc0, event handler 0x23190.
import {gradient} from './raster.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
import {mm,xform,faceOf,localVertices} from './te2rb.js';
import {normals,lightIdx} from './part3.js';
import {flatPoly,halfAddSpan,avgSpan} from './raster.js';
import {nodeMatrix,blit} from './part7.js';
const f=Math.fround, W=512, H=256;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
// loop-free schedule by default (re/golden/rows.json); new Part9(d,fx,sched) with sched = schedule.js partSchedule(...) runs it on another one (Session 30)
export let START=154.54, FIRST_FRAME=3865, LAST_FRAME=4144;
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;}, sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const ry=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const trans=(x,y,z)=>{const m=mid();m[12]=f(x);m[13]=f(y);m[14]=f(z);return m;};    // 0x3ad80 / 0x3ad00
const DEPTHK=f(4096/1000);   // depth bucket scale of this part's 3D context (the item order equals the original's at 3865-3866 with this value only, among those tried)
const PROJ=(()=>{const m=mid();m[0]=f(0.6);m[5]=f(1.2);return m;})();
function normCols(M){const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}

// 0x22d66 loop: each vertex v of the rest shape moves towards the sphere of radius 110 along its direction:
//   a = sin(((y*0.02343)*1.4 + (x*0.01012)*1.4) + tt*0.06)*0.45 + 0.25, tt = float32(dT*30); k = (1 - a) + (110*w)*a, w = float32(1/|v|) (set at load)
export function morph(rest,w,tt,out=new Float32Array(rest.length)){
  for(let i=0;i<rest.length/3;i++){ const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2];
    const a=xsin(((y*0.02343)*1.4+(x*0.01012)*1.4)+tt*0.06)*0.45+0.25, k=(1-a)+(w[i]*110)*a;
    out[3*i]=f(k*x); out[3*i+1]=f(k*y); out[3*i+2]=f(k*z); }
  return out;
}
// camera kicks set by the event handler 0x23190 on every 16th row: [event time (row time, float32), decay, kick vector]; offset = 0.5^((t - time)*decay) * kick.
// The values are the ones the handler leaves in the part object (observed by hook over the whole part on the loop-free schedule).
// Session 30: the handler 0x23190 read: on a row byte multiple of 16 it stores f(time) in +0x4c and runs case [+0x60] of its jump table 0x23158
// (cases 0..10, then nothing), then [+0x60]++. Case n sets decay +0x50 and kick +0x54..; case 5 also swaps the meshes (SWAP). CASES = the 11 cases:
const CASES=[[5,[0,0,40]],[5,[-50,0,40]],[8,[0,40,0]],[8,[0,-40,0]],[5,[0,40,0]],[8,[-50,0,80]],[8,[50,0,60]],[5,[0,0,-40]],[8,[40,0,60]],[5,[0,0,-40]],[5,[-90,0,80]]];
function kicksOf(rows){ const out=[]; let n=0; for(const [pos,time] of rows) if((pos&0xff)%16===0){ if(n<=10) out.push([time,...CASES[n]]); n++; } return out; }
let SWAP=162.54;
let KICKS=[[154.54,5,[0,0,40]],[156.14,5,[-50,0,40]],[157.74,8,[0,40,0]],[159.34,8,[0,-40,0]],[160.94,5,[0,40,0]],[162.54,8,[-50,0,80]],[164.14,8,[50,0,60]]];

// colour tables built by the init 0x22770 with 0x43880 gradients (part10.js gradient), equal to the tables read from memory before (256/256 entries each, Session 28):
// GeoSphere0 of spiff1: black, black -> (255, 190, 20) over 128..227, -> (255, 220, 100) over 228..255; inner: all black (its average span only halves the
// background); 4xbold: black, black -> (255, 160, 20) over 128..227, -> white over 228..255
const mkTable=g=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[0,0,0],0,256); for(const a of g) gradient(p,...a); return p; };
const TABLE_A=mkTable([[[0,0,0],[255,190,20],128,100],[[255,190,20],[255,220,100],228,28]]), TABLE_BLACK=mkTable([]),
  TABLE_B=mkTable([[[0,0,0],[255,160,20],128,100],[[255,160,20],[255,255,255],228,28]]);
export class Part9{
  constructor(d,fx,sched){
    if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; KICKS=kicksOf(sched.rows); SWAP=KICKS[5]?KICKS[5][0]:Infinity; }
    const mesh=M=>{ const local=localVertices(new Float32Array(b64(M.v)),M.m.map(f)), w=new Float32Array(local.length/3);
      for(let i=0;i<w.length;i++){ const x=local[3*i],y=local[3*i+1],z=local[3*i+2]; w[i]=f(1/Math.sqrt((y*y+x*x)+z*z)); }
      return {name:M.name,local,w,f:new Uint16Array(b64(M.f)),node:nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f))}; };
    const T=[TABLE_A,TABLE_BLACK];   // (part9.json still carries the dumped tables, unused: equal to these)
    // scene A = spiff1.3ds (GeoSphere0 morphing, half-add span; inner static, average span); scene B = 4xbold.3ds (GeoSphere0, half-add span),
    // swapped in by the event handler's case 5 (0x232e6: object +0x48/+0x3c/+0x30 = +0x44/+0x38/+0x2c) at the row of 162.54 s
    this.sceneA=d.meshes.map((M,i)=>Object.assign(mesh(M),{table:T[i],span:i?avgSpan:halfAddSpan}));
    this.sceneB=d.meshesB?d.meshesB.map(M=>Object.assign(mesh(M),{table:TABLE_B,span:halfAddSpan})):[];
    let o=0; const cut=n=>fx.slice(o,o+=n);
    this.bg=cut(W*H); this.pal=new Uint32Array(cut(1024).buffer);
    const s=d.strip, n=s.w*s.h; this.strip={w:s.w,h:s.h,d:new Uint32Array(cut(4*n).buffer),m:cut(n)};
  }
  scene(k){ return k*0.04>=SWAP?this.sceneB:this.sceneA; }
  kick(t){ let K=KICKS[0]; for(const e of KICKS) if(t>=e[0]) K=e; const p=Math.pow(0.5,(t-f(K[0]))*K[1]); return trans(p*K[2][0],p*K[2][1],p*K[2][2]); }
  view(k){ const t=k*0.04, dT=t-START; return mm(mm(rx(f(dT*0.051)),ry(f(dT*-0.31))),mm(this.kick(t),trans(0,0,150))); }
  matrices(k){ const Vp=mm(this.view(k),PROJ); return this.scene(k).map(m=>mm(m.node,Vp)); }
  // light for 0x366d0: (0, 0, 1) through 0x315f0 with 0x3b170(0x3b090(M)), M = ((rx(dT*0.051)*ry(dT*-0.31))*rx(0.4))*ry(0.21) (products in that order); 0x3b090 = normCols
  // (columns scaled by 1/length), 0x3b170 = 3x3 transpose, so the light is the third column of normCols(M)
  light(k){ const dT=k*0.04-START, M=normCols(mm(mm(mm(rx(f(dT*0.051)),ry(f(dT*-0.31))),rx(0.4)),ry(0.21))); return [M[2],M[6],M[10]]; }
  items(k){ const dT=k*0.04-START, Ms=this.matrices(k), q=[], sc=this.scene(k), V=sc.map((m,i)=>i?m.local:morph(m.local,m.w,f(dT*30)));
    sc.forEach((m,mi)=>{ const C=xform(V[mi],Ms[mi]);
      for(let j=0;j<m.f.length/3;j++){
        const P=[0,1,2].map(i=>{const a=m.f[3*j+i];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:null,fl:0};});
        const r=faceOf(P,false,0,DEPTHK); if(r&&r.idx>=0&&r.idx<4096) q.push({idx:r.idx,n:q.length,mi,j,vs:r.vs,back:r.back}); } });
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);
    return {q,V}; }
  render(k,surf){
    const dT=k*0.04-START, S={buf:surf,w:W,h:H,pitch:W};
    for(let i=0;i<W*H;i++) surf[i]=this.pal[this.bg[i]];   // 0x43590: the 8-bit background through its palette
    // 3D pass 0x36250: front faces only; GeoSphere0 with the half-add span 0x834ce, inner with the average span 0x83417; light index 0x366d0 from the
    // face normals (0x34150 recomputes the morphed mesh's each frame) turned by normCols of the node matrix
    const {q,V}=this.items(k), L=this.light(k);
    const sc=this.scene(k), LI=sc.map((m,mi)=>{ const R=Float32Array.from(m.node); R[12]=R[13]=R[14]=0; return lightIdx(xform(normals(V[mi],m.f),normCols(R)),L); });
    for(const it of q){ const m=sc[it.mi]; flatPoly(S,it.vs.map(v=>({x:v.sx,y:v.sy})),m.span(m.table[LI[it.mi][it.j]])); }
    // strip sprite (0x31030, row fn A) tiled down x = 14 with period h-12, from trunc(dT*-63) mod (h-12), lowered until it starts above the top (loop 0x23104)
    const sp=this.strip, per=sp.h-12; let y=Math.trunc(dT*-63)%per; while(y+sp.h>0) y-=per;
    for(;y<H;y+=per) blit(surf,sp,14,y);
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // border cleared by the main loop
    return surf; }
}
