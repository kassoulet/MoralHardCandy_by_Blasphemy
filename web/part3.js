// Part 3 (56.0-75.2 s) of Moral Hard Candy: the "NGon01" mesh (2487 vertices, 3200 triangles) deformed by a travelling wave, flat additive faces coloured by a per-face light index,
// procedural camera from a matrix chain, sprite layers on top. Port of the part's frame function 0x2af00 (float32 per x87 operation, PC=24) onto the part-2 engine
// (poly/fill recompiles). Pure function of the frame number k on the harness grid (t_k = 56.2 + 0.2 k accumulated in doubles); state is replayed from the start.
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
export const START=56.0, FIRST=56.2, STEP=0.2, NFRAMES=96;
const PI=Math.PI;
// ---- matrices (row vectors; same code as te2rb.js)
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
export function mm(A,B){const o=new Float32Array(16);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const p0=f(A[i*4]*B[j]),p1=f(A[i*4+1]*B[4+j]),p2=f(A[i*4+2]*B[8+j]),p3=f(A[i*4+3]*B[12+j]);o[i*4+j]=f(f(f(p0+p1)+p2)+p3);}
  return o;}
export const rx=a=>{a=f(a);const s=f(Math.sin(a)),c=f(Math.cos(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};
export const ry=a=>{a=f(a);const s=f(Math.sin(a)),c=f(Math.cos(a)),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};
export const trans=(x,y,z)=>{const m=mid();m[12]=x;m[13]=y;m[14]=z;return m;};
// 0x3b090: scale the three columns to unit length (length = sqrt((a+b)+c) of float32 squares, 1/len in float32, M*diag(1/len))
function normCols(M){
  const r=[0,1,2].map(j=>{const a=f(M[4+j]*M[4+j]),b=f(M[j]*M[j]),c=f(M[8+j]*M[8+j]);return f(1/f(Math.sqrt(f(f(f(a+b))+c))));});
  const S=mid();S[0]=r[0];S[5]=r[1];S[10]=r[2];return mm(M,S);}
function transp3(M){const o=mid();for(let r=0;r<3;r++)for(let c=0;c<3;c++)o[r*4+c]=M[c*4+r];return o;}   // 0x3b170
// 0x36250: scale(2/ctx[0x24], 2/ctx[0x28], 1) with the 3D context's view-volume floats 1.8181819 / 0.90909094 (boot memory; part 2 has 8 / 4)
export const PROJ=(()=>{const m=mid();m[0]=f(2/f(20/11));m[5]=f(2/f(10/11));return m;})();
// ---- constants read from the original's data (hex = float32 / double bit patterns of the immediates in 0x2af00 / 0x2bd30)
const _dv=new DataView(new ArrayBuffer(8));
const flo=h=>{_dv.setUint32(0,h);return _dv.getFloat32(0);}, dbl=(hi,lo)=>{_dv.setUint32(0,hi);_dv.setUint32(4,lo);return _dv.getFloat64(0);};
const PITCH1=flo(0xbf5a1cac), YAW2=flo(0x3e570a3d);
const A58={0xc00:dbl(0xbfded916,0x872b020c),0xc08:dbl(0x3fd20c49,0xba5e353f),0xc10:dbl(0xbfd20c49,0xba5e353f),0xc18:dbl(0xbfd20c49,0xba5e353f)};
// ---- part object state (0x2af00 / event handler 0x2bd30)
const initState=()=>({last:START,a50:0,a58:0.182,a60:0,f30:START,f34:0,f38:0,fl70:0,t74:START,fl7c:0,t80:START,c88:0});
function applyEvent(s,code,time){
  const a=f(Math.round(time*1000)*0.001);   // the handler gets the music row's time as a float32-rounded double
  if(code===0xb10||code===0xb20){s.f34=f(0.3);s.f38=7;s.f30=a;}
  if(code in A58)s.a58=A58[code];
  if(code===0xc18){s.fl70=1;s.t74=a;s.fl7c=1;s.t80=a;}
  if((code&255)%4===2)s.c88++;
}
// per-call update of the state + everything 0x2af00 derives from it before the geometry
function stepFrame(s,t){
  const tt=f(t-START); let A=82;
  if(s.fl70){let x=f(f(t-s.t74)*1.6); if(x>=PI)x=PI; A=f(f(f(Math.cos(x)*1.2)-0.2)*A);}
  const d=f(t-s.last); s.a50=f(s.a50-f(d*s.a58)); s.a60=f(f(d*A)+s.a60); s.last=t;
  const Rf=f(s.a60%65);
  let q=f(f(f(t-s.f30)*s.f38)-0.3); if(q>=PI)q=PI;
  const amp=f(f(f(f(Math.cos(q)*0.5)+0.5)*s.f34)+1);
  let fade=0; if(s.fl7c){let x=f(f(t-s.t80)*0.061); fade=x<=0?0:x>=1?1:x;}   // [esp+0x144]
  const F1=Math.min(f(f(tt*6)+120),225);
  const res3=mm(mm(mm(trans(0,-40,0),ry(s.a50)),rx(PITCH1)),trans(0,0,F1));
  const M7=normCols(mm(mm(res3,rx(0)),ry(YAW2))), M8=transp3(M7);
  return {t,tt,Rf,amp,fade,cam:res3,L:[M8[8],M8[9],M8[10]],c88:s.c88,s:{...s}};
}
export function replay(ev){
  const s=initState(),out=[]; let t=FIRST,i=0;
  for(let k=0;k<NFRAMES;k++){while(i<ev.length&&ev[i][1]<=t)applyEvent(s,ev[i][0],ev[i++][1]); out.push(stepFrame(s,t)); t+=STEP;}
  return out;
}
// 0x2b1b1 loop: travelling wave on the model's y (height), z shifted by the wave phase
export function deform(src,fr){
  const n=src.length/3,o=new Float32Array(src.length),nR=-fr.Rf,B=f(f(fr.tt)*2),tk=f(fr.tt*1.876);
  for(let i=0;i<n;i++){
    const x=src[3*i],y=src[3*i+1],z=src[3*i+2],zz=f(z+nR);
    const ca=Math.cos(f(f(zz*0.01234)+tk)), sb=Math.sin(f(f(x*0.01443)+B));
    const dd=f(ca*f(sb*0.3));
    o[3*i]=x; o[3*i+1]=f(f(y*f(dd+0.6))*fr.amp); o[3*i+2]=zz;
  }
  return o;
}
// face normals as 0x347e0 recomputes them each frame: cross(e2,e1) of the float32 edges, normalised by the float32 reciprocal of the length
export function normals(V,F){
  const nf=F.length/3,o=new Float32Array(nf*3);
  for(let k=0;k<nf;k++){
    const a=3*F[3*k],b=3*F[3*k+1],c=3*F[3*k+2];
    const e1=[f(V[b]-V[a]),f(V[b+1]-V[a+1]),f(V[b+2]-V[a+2])],e2=[f(V[c]-V[a]),f(V[c+1]-V[a+1]),f(V[c+2]-V[a+2])];
    const x=f(f(e2[1]*e1[2])-f(e2[2]*e1[1])),y=f(f(e2[2]*e1[0])-f(e2[0]*e1[2])),z=f(f(e2[0]*e1[1])-f(e2[1]*e1[0]));
    const r=f(1/f(Math.sqrt(f(f(f(x*x)+f(y*y))+f(z*z)))));
    o[3*k]=f(x*r);o[3*k+1]=f(y*r);o[3*k+2]=f(z*r);
  }
  return o;
}
// light index: idx = trunc(128-126*(pi/2-acos d)*(2/pi)) (extended precision in the original) as a search in float32 thresholds D[j] = largest d with idx>=j (re/p3_export.py)
export function lightIdx(N,L,thr){
  const nf=N.length/3,o=new Uint8Array(nf);
  for(let k=0;k<nf;k++){
    const d=f(f(f(N[3*k]*L[0])+f(N[3*k+1]*L[1]))+f(N[3*k+2]*L[2]));
    let lo=0,hi=256;   // largest j in 0..256 with d<=thr[j] (thr is decreasing in j; thr[0]=2)
    while(lo<hi){const m=(lo+hi+1)>>1; if(d<=thr[m])lo=m; else hi=m-1;}
    o[k]=lo&255;
  }
  return o;
}
// ---- rendering (0x36250 pass on the part-2 engine, then the layers 0x2af00 draws on top)
import {setupMem,SURF,addFill,buildFill} from './poly.js';
import {fill} from './fill_gen.js';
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
const halfAdd=(m,id,a)=>{   // span fn 0x834ce: dst = paddusb((dst>>1)&0x7f7f7f7f, c)
  const M=new Uint32Array(m.buffer); let dst=m.getInt32(a,true)>>>2; const c=m.getUint32(a+4,true),n=m.getInt32(a+8,true);
  for(let i=0;i<n;i++,dst++)M[dst]=addB(M[dst]>>>1&0x7f7f7f7f,c);
};
export class Part3{
  constructor(d,fx){
    this.src=new Float32Array(b64(d.v)); this.F=new Uint16Array(b64(d.f)); this.thr=new Float32Array(b64(d.thr)); this.mat=new Uint32Array(b64(d.mat));
    this.st=replay(d.ev); this.fx=fx; this.mem=setupMem(null);
  }
  // the 0x36250 pass: deformed mesh, flat additive faces
  scene(k,s32){
    const fr=this.st[k],V=deform(this.src,fr),N=normals(V,this.F),I=lightIdx(N,fr.L,this.thr);
    const C=xform(V,mm(fr.cam,PROJ)),{m}=this.mem,F=this.F,q=[]; s32.fill(CLEAR);
    for(let i=0;i<F.length/3;i++){
      const P=[0,1,2].map(j=>{const a=F[3*i+j];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:null,fl:0};});
      const r=faceOf(P,false,0,DEPTHK); if(r&&r.idx>=0&&r.idx<4096)q.push({idx:r.idx,n:i,vs:r.vs,li:I[i]});
    }
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);   // 4096 depth buckets, head insertion (LIFO within a bucket); the fill is not commutative here
    for(const e of q)fill(m,buildFill(m,e.vs.map(v=>[v.sx,v.sy]),e.li,this.mat),0x1f0000,halfAdd);
  }
  // gradient streak: 512 grey levels from a 5-term sin/cos sum, subtracted (psubusb) from every row
  streak(fr){
    const tt=fr.tt,p=[1.8378,1.842,2.5641,0.9947,1.1983].map(c=>f(tt*c)),F42=f(fr.fade*0.42),base=f(0.9-F42),g=new Uint32Array(W);
    for(let i=0;i<W;i++){
      const e=[Math.sin(f(f(i*0.01775)+p[0])),Math.cos(f(f(i*0.006461)+p[1])),Math.cos(f(f(i*0.016456)-p[2])),Math.sin(f(f(i*0.020295)+p[3])),Math.sin(f(f(i*0.047235)-p[4]))].map(x=>f(x*0.061));
      let s=f(base+e[0]); s=f(s+e[1]); s=f(s+e[2]); s=f(s+e[3]); s=f(s+e[4]);
      const v=Math.min(255,Math.max(0,Math.trunc(f(s*255)))),c=255-v; g[i]=(c<<16|c<<8|c)>>>0;
    }
    return g;
  }
  // full frame k (0..95) into surf (Uint32Array 512x256, 0xXXRRGGBB)
  render(k,surf){
    const fr=this.st[k],fx=this.fx,T=fx.T; this.scene(k,new Uint32Array(this.mem.mem,SURF,W*H)); surf.set(new Uint32Array(this.mem.mem,SURF,W*H));
    for(let i=0;i<W*H;i++)surf[i]=addB(surf[i],fx.bg[i]);
    const g=this.streak(fr); for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;surf[i]=subB(surf[i],g[x]);}
    const t=fr.t,s=fr.s;
    const F2=s.fl7c?Math.min(1,Math.max(0,f(f(t-s.t80)*0.3))):0, o1=f(f(1-F2)*0.79);
    if(o1>0)sprite(surf,fx.hex,(W-fx.hex.w)>>1,(H-fx.hex.h)>>1,o1,0,W,T);
    const o2=f(fr.fade*0.5);
    if(o2>0){const w=Math.max(1,fx.cir.w),off=Math.trunc(f(fr.tt*45)); let x=off%w; while(fx.cir.w+x>0)x-=w; for(;x<W;x+=w)sprite(surf,fx.cir,x,(H-fx.cir.h)>>1,o2,0,W,T);}
    if(s.fl7c){
      const U=Math.min(1,Math.max(0,f(f(f(t-s.t80)-3)*0.2))),o3=f(U*0.6); let x=Math.trunc(f(f(t-s.t80)*-30.3)),n=s.c88%4;
      if(o3>0)for(;x<W;x+=100,n=(n+1)%4)sprite(surf,fx.knap[n],x,(H-67)>>1,o3,0,W,T);
    }
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // 0x1d400 clears the 1-px border after the render
    return surf;
  }
}
