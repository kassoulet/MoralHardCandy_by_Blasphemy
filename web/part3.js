// Part 3 (56.0-75.2 s) of Moral Hard Candy: the "NGon01" mesh (2487 vertices, 3200 triangles) deformed by a travelling wave, flat additive faces coloured by a per-face light index,
// procedural camera from a matrix chain, sprite layers on top. Port of the part's frame function 0x2af00 onto the part-2 engine
// (flat polygons: raster.js). x87 at 53 bits, round to nearest (the demo's CW 0x127f): doubles, float32 only at the original's stores; frame k at t = k*0.04,
// part 3 = frames 1401..1880; the object state is replayed from the part's first call (no geometry, cheap).
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
import {sin as xsin,cos as xcos,atan2 as xatan2} from './libm.mjs';
import {mm} from './te2rb.js';
export let START=56.0, FIRST_FRAME=1401, LAST_FRAME=1880, FT=0.04;   // part 3 = the original's frames 1401..1880 (t = k*0.04)
const PI=Math.PI, PIH=1.5707963267948966;
// ---- matrices (row vectors; mm = 0x3aa50 as in te2rb.js: one float32 store per element)
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
const sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20 (angle passed as float32)
const ry=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const trans=(x,y,z)=>{const m=mid();m[12]=x;m[13]=y;m[14]=z;return m;};              // 0x3ad80
// 0x3b090: scale the three columns to unit length: r_j = float(1/sqrt((M[4+j]^2 + M[j]^2) + M[8+j]^2)) in double, then M*diag(r)
function normCols(M){
  const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j]));
  return mm(M,S);}
function transp3(M){const o=mid();for(let r=0;r<3;r++)for(let c=0;c<3;c++)o[r*4+c]=M[c*4+r];return o;}   // 0x3b170
// 0x36250: scale(2/ctx[0x24], 2/ctx[0x28], 1) with the 3D context's view-volume floats 1.8181819 / 0.90909094 (boot memory; part 2 has 8 / 4)
export const PROJ=(()=>{const m=mid();m[0]=f(2/f(20/11));m[5]=f(2/f(10/11));return m;})();
// ---- constants read from the original's data (hex = float32 / double bit patterns of the immediates in 0x2af00 / 0x2bd30)
const _dv=new DataView(new ArrayBuffer(8));
const flo=h=>{_dv.setUint32(0,h);return _dv.getFloat32(0);}, dbl=(hi,lo)=>{_dv.setUint32(0,hi);_dv.setUint32(4,lo);return _dv.getFloat64(0);};
const PITCH1=flo(0xbf5a1cac), YAW2=flo(0x3e570a3d);
const A58={0xc00:dbl(0xbfded916,0x872b020c),0xc08:dbl(0x3fd20c49,0xba5e353f),0xc10:dbl(0xbfd20c49,0xba5e353f),0xc18:dbl(0xbfd20c49,0xba5e353f)};
// ---- part object state (0x2af00 / event handler 0x2bd30). Doubles except f30..f38 (float32 fields of the object).
const initState=()=>({last:START,a50:0,a58:0.182,a60:0,f30:START,f34:0,f38:0,fl70:0,t74:START,fl7c:0,t80:START,c88:0});
function applyEvent(s,code,time){   // time = the music row's time (double)
  if(code===0xb10||code===0xb20){s.f34=f(0.3);s.f38=7;s.f30=f(time);}
  if(code in A58)s.a58=A58[code];
  if(code===0xc18){s.fl70=1;s.t74=time;s.fl7c=1;s.t80=time;}
  if((code&255)%4===2)s.c88++;
}
// per-call update of the state (0x2af00 prologue) + what it derives from it before the geometry; x87 at 53 bits, round to nearest (CW 0x127f)
function stepFrame(s,t){
  const dT=t-START, tt=f(dT); let A=82;
  if(s.fl70){let x=(t-s.t74)*1.6; if(x>=PI)x=PI; A=(xcos(x)*1.2+-0.2)*A;}
  const d=t-s.last; s.a50=s.a50-d*s.a58; s.a60=d*A+s.a60; s.last=t;
  const Rf=f(s.a60%65);
  let q=(t-s.f30)*s.f38+-0.3; if(q>=PI)q=PI;
  const amp=f((xcos(q)*0.5+0.5)*s.f34+1);
  let F1=dT*6+120; if(F1>=225)F1=225;
  const res3=mm(mm(mm(trans(0,-40,0),ry(s.a50)),rx(PITCH1)),trans(0,0,f(F1)));
  const M7=normCols(mm(mm(res3,rx(0)),ry(YAW2))), M8=transp3(M7);
  let fade=0; if(s.fl7c){const x=(t-s.t80)*0.061; fade=f(x<=0?0:x>=1?1:x);}   // [esp+0x144], a float32
  return {t,dT,tt,Rf,amp,fade,cam:res3,L:[M8[8],M8[9],M8[10]],c88:s.c88,s:{...s}};
}
// 0x2b1b1 loop: travelling wave on the model's y (height), z shifted by the wave phase (extended stack, PC53: doubles, stores float32)
export function deform(src,fr){
  const n=src.length/3,o=new Float32Array(src.length),nR=f(-fr.Rf),B=f(fr.tt*2),tk=fr.tt*1.876,amp=fr.amp;
  for(let i=0;i<n;i++){
    const x=src[3*i],y=src[3*i+1],z=src[3*i+2];
    const ca=xcos((z+nR)*0.01234+tk), sb=xsin(x*0.01443+B);
    const dd=(sb*0.3)*ca;
    o[3*i]=x; o[3*i+1]=(y*(dd+0.6))*amp; o[3*i+2]=z+nR;
  }
  return o;
}
// face normals (0x34150) on the deformed mesh: float32 edges, cross product stored float32, length float32, 1/len in double
export function normals(V,F){
  const nf=F.length/3,o=new Float32Array(nf*3);
  for(let k=0;k<nf;k++){
    const a=3*F[3*k],b=3*F[3*k+1],c=3*F[3*k+2];
    const e1=[f(V[b]-V[a]),f(V[b+1]-V[a+1]),f(V[b+2]-V[a+2])],e2=[f(V[c]-V[a]),f(V[c+1]-V[a+1]),f(V[c+2]-V[a+2])];
    const x=f(e2[1]*e1[2]-e2[2]*e1[1]),y=f(e2[2]*e1[0]-e2[0]*e1[2]),z=f(e2[0]*e1[1]-e2[1]*e1[0]);
    const r=1/f(Math.sqrt((y*y+x*x)+z*z));
    o[3*k]=f(x*r);o[3*k+1]=f(y*r);o[3*k+2]=f(z*r);
  }
  return o;
}
// light index 0x347e0: d = (n1 L1 + n0 L0) + n2 L2 in double; d <= -1 -> -1, else float(d) capped at 1; idx = trunc(128 - ((pi/2 - acos d)*126)*(2/pi)) & 255
// (Watcom acos 0x54ebc = pi/2 - atan2(x, sqrt(1-x^2)))
const acos=x=>PIH-xatan2(x,Math.sqrt(1-x*x));
export function lightIdx(N,L){
  const nf=N.length/3,o=new Uint8Array(nf);
  for(let k=0;k<nf;k++){
    const d=(N[3*k+1]*L[1]+N[3*k]*L[0])+N[3*k+2]*L[2];
    let c; if(d<=-1)c=-1; else{c=f(d); if(c>=1)c=1;}
    o[k]=Math.trunc(128-((PIH-acos(c))*126)*0.6366197723675814)&255;
  }
  return o;
}
// ---- rendering (0x36250 pass on the part-2 engine, then the layers 0x2af00 draws on top)
import {flatPoly,halfAddSpan,gradient} from './raster.js';
import {xform,faceOf} from './te2rb.js';
import {sprite} from './te2rbfx.js';
const DEPTHK=Math.fround(4096/500);   // ctx+0x38 while part 3 runs (part 2: 4096/88000), read from the emulator
const W=512,H=256, CLEAR=0x233854;   // 0x43730(0x23,0x54,0x38) -> 0x43390 clears the surface to this colour first
export function parseFx(b){   // b: inflated bytes of part3_fx.bin: biku2 (B,G,R,0 x 512x256) | sekskant 195x168 RGBA | cirkmat 30x109 RGBA | knap1..4 67x67 RGBA | blend table T (256x256)
  let o=0; const cut=n=>b.subarray(o,o+=n);
  const spr=(w,h)=>{const r=cut(w*h*4),d=new Uint32Array(w*h); for(let i=0;i<w*h;i++) d[i]=((255-r[4*i+3])<<24|r[4*i]<<16|r[4*i+1]<<8|r[4*i+2])>>>0; return {w,h,d};};
  const bg=new Uint32Array(cut(W*H*4).slice().buffer);
  const hex=spr(195,168),cir=spr(30,109),knap=[0,1,2,3].map(()=>spr(67,67)),T=cut(65536);
  return {bg,hex,cir,knap,T};
}
const addB=(d,s)=>{let r=0;for(let k=0;k<32;k+=8)r|=Math.min(255,(d>>>k&255)+(s>>>k&255))<<k;return r>>>0;};   // 0x8306f paddusb
const subB=(d,s)=>{let r=0;for(let k=0;k<32;k+=8)r|=Math.max(0,(d>>>k&255)-(s>>>k&255))<<k;return r>>>0;};  // 0x830e2 psubusb
const rint=x=>{const r=Math.round(x);return (r-x===0.5&&r%2!==0)?r-1:r;};
// material colour table by light index, built by the init (0x2aa20..0x2ab53) with the gradient routine 0x43880: black, black -> (50, 80, 120) over 113..176,
// -> (155, 235, 255) over 177..245, that colour up to 255; equal to the table read from memory before (256/256 entries, Session 31)
export const MAT=(()=>{ const p=new Uint32Array(256), c1=[50,80,120], c2=[155,235,255]; gradient(p,[0,0,0],[0,0,0],0,256); gradient(p,[0,0,0],c1,113,64); gradient(p,c1,c2,177,69); gradient(p,c2,c2,246,10); return p; })();
export class Part3{
  constructor(d,fx,sched){
    this.src=new Float32Array(b64(d.v)); this.F=new Uint16Array(b64(d.f)); this.mat=MAT;
    this.ev=d.ev; this.fx=fx; this.cs=null;
    if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; this.ev=sched.rows; }   // another music schedule (schedule.js, Session 30)
  }
  // state of frame k: replayed from the part's first call (cheap: no geometry); events whose row time <= t apply before the call at t
  state(k){
    if(!this.cs||this.cs.k>k) this.cs={k:FIRST_FRAME-1,s:initState(),i:0,fr:null};
    const c=this.cs;
    while(c.k<k){ c.k++; const t=c.k*FT; while(c.i<this.ev.length&&this.ev[c.i][1]<=t){applyEvent(c.s,this.ev[c.i][0],this.ev[c.i][1]);c.i++;} c.fr=stepFrame(c.s,t); }
    return c.fr;
  }
  // the 0x36250 pass, queue: deformed mesh, faces culled/clipped/projected, depth-sorted
  faces(k){
    const fr=this.state(k),V=deform(this.src,fr),N=normals(V,this.F),I=lightIdx(N,fr.L);
    const C=xform(V,mm(fr.cam,PROJ)),F=this.F,q=[];
    for(let i=0;i<F.length/3;i++){
      const P=[0,1,2].map(j=>{const a=F[3*i+j];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:null,fl:0};});
      const r=faceOf(P,false,0,DEPTHK); if(r&&r.idx>=0&&r.idx<4096)q.push({idx:r.idx,n:i,vs:r.vs,li:I[i]});
    }
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);   // 4096 depth buckets, head insertion (LIFO within a bucket); the fill is not commutative here
    return q;
  }
  // draw: clear, then each face as a flat polygon with span fn 0x834ce (halve, then add the material colour of its light index)
  scene(k,s32){
    s32.fill(CLEAR); const S={buf:s32,w:W,h:H,pitch:W};
    for(const e of this.faces(k)) flatPoly(S,e.vs.map(v=>({x:v.sx,y:v.sy})),halfAddSpan(this.mat[e.li]));
  }
  // gradient streak (0x2b543): 512 grey levels from a 5-term sin/cos sum (doubles; phases from the double dT), subtracted (psubusb) from every row
  streak(fr){
    const dT=fr.dT,p=[1.8378,1.842,2.5641,0.9947,1.1983].map(c=>dT*c),base=0.9-fr.fade*0.42,g=new Uint32Array(W);
    for(let i=0;i<W;i++){
      const s=((((base+xsin(i*0.01775+p[0])*0.061)+xcos(i*0.006461+p[1])*0.061)+xcos(i*0.016456-p[2])*0.061)+xsin(i*0.020295+p[3])*0.061)+xsin(i*0.047235-p[4])*0.061;
      let v=Math.trunc(s*255); v=v<=0?0:v>=255?255:v; const c=255-v; g[i]=(c<<16|c<<8|c)>>>0;
    }
    return g;
  }
  // full frame k (0..95) into surf (Uint32Array 512x256, 0xXXRRGGBB)
  render(k,surf){
    const fr=this.state(k),fx=this.fx,T=fx.T; this.scene(k,surf);
    for(let i=0;i<W*H;i++)surf[i]=addB(surf[i],fx.bg[i]);
    const g=this.streak(fr); for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;surf[i]=subB(surf[i],g[x]);}
    const t=fr.t,s=fr.s;
    const cl=x=>x<=0?0:x>=1?1:x, F2=s.fl7c?f(cl((t-s.t80)*0.3)):0, o1=f((1-F2)*0.79);
    if(o1>0)sprite(surf,fx.hex,(W-fx.hex.w)>>1,(H-fx.hex.h)>>1,o1,0,W,T);
    const o2=f(fr.fade*0.5);
    if(o2>0){const w=Math.max(1,fx.cir.w),off=Math.trunc(fr.dT*45); let x=off%w; while(fx.cir.w+x>0)x-=w; for(;x<W;x+=w)sprite(surf,fx.cir,x,(H-fx.cir.h)>>1,o2,0,W,T);}
    if(s.fl7c){
      const U=f(cl(((t-s.t80)+-3)*0.2)),o3=f(U*0.6); let x=Math.trunc((t-s.t80)*-30.3),n=s.c88%4;
      if(o3>0)for(;x<W;x+=100,n=(n+1)%4)sprite(surf,fx.knap[n],x,(H-67)>>1,o3,0,W,T);
    }
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // 0x1d400 clears the 1-px border after the render
    return surf;
  }
}
