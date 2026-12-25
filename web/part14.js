// Part 14 (part object 13, vtable 0x106cd4: init 0x24100, start 0x24500, render 0x24530; frames 5625-6368, t >= 224.94 s): scrollbg, checkers,
// blogo1, boxphere.3ds.
import {stretchBlit} from './raster.js';
import {mm,xf315} from './te2rb.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
import {xform,faceOf,localVertices} from './te2rb.js';
import {flatPoly,halfAddSpan} from './raster.js';
import {nodeMatrix} from './part7.js';
import {normals,lightIdx} from './part3.js';
import {PROJ} from './part12.js';
import {gradient} from './raster.js';
const f=Math.fround, W=512, H=256;
// loop-free schedule by default (re/golden/rows.json); new Part14(d,fx,sched) with sched = schedule.js partSchedule(...) runs it on another one (Session 30)
export let START=224.94, FIRST_FRAME=5625, LAST_FRAME=6368;
let ROWS14=[[0x2e00,234.74]];   // the handler only acts on position 0x2e00 (music time of order 0x2e row 0, re/golden/rows.json)
// 0x31030: row fn A (opacity 1): dst = ((dst*sa)>>8) + src per byte (wrapping); row fn B (0x82f07): dst = ((dst*T[op][sa])>>8) + ((src*op)>>8)
export function sprite(surf,sp,x,y,o,T){
  if(!(o>0)) return;   // o <= 0 draws nothing (re/NOTES.md, part 1)
  const op=Math.trunc(f(o*256)), A=o>=1||op>=255;
  for(let yy=Math.max(0,y);yy<Math.min(H,y+sp.h);yy++) for(let xx=Math.max(0,x);xx<Math.min(W,x+sp.w);xx++){
    const j=(yy-y)*sp.w+xx-x; if(!sp.m[j]) continue; const s=sp.d[j], sa=s>>>24, i=yy*W+xx, d=surf[i], w=A?sa:T[op*256+sa]; let r=0;
    for(let c=0;c<24;c+=8) r|=((((d>>>c&255)*w>>8)+(A?(s>>>c&255):((s>>>c&255)*op>>8)))&255)<<c; surf[i]=r>>>0; }
}
// tiling start of the render's scroll loops: y = off % period (C remainder), lowered by the period while h + y > 0
const startY=(off,h,period)=>{ let y=off%period; while(h+y>0) y-=period; return y; };
// checker columns (0x24605..0x24a0d): [speed, x, opacity]; each column y from trunc(T*speed), the 24x256 checkers sprite tiled down
const COLS=[[1.2,400,0.2],[0.8,424,0.5],[0.4,448,0.2],[0.8,40,0.1],[0.4,64,0.3],[0.6,88,0.1]];
const rx=a=>{const s=f(xsin(f(a))),c=f(xcos(f(a))),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const trans=(x,y,z)=>{const m=mid();m[12]=f(x);m[13]=f(y);m[14]=f(z);return m;};                     // 0x3ad80
const DEPTHK=f(4096/1000);   // far 1000 (init: 0x36190)
function normCols(M){const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
const ry=a=>{const s=f(xsin(f(a))),c=f(xcos(f(a))),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const rz=a=>{const s=f(xsin(f(a))),c=f(xcos(f(a))),m=mid();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;};   // 0x3ac60
// per-bone phase factors, float table at 0x107804
const BONE=[2,2,2,2,2,2,2,2,2,-2];
// the ten bend directions (loop 0x24ae4..0x24c36): bone i = (-1, 0, 0) through rz(b)*ry(a), a = f(BONE[i]*(Tf*0.01) + i*1.3962634015954636),
// b = f(sin((1 + i*0.0904)*(Tf*0.0231) + i)*0.4), Tf = f(T) (the product order is the one whose zero entry matches the hooked matrices)
export function bones(T){ const Tf=f(T), out=[], o=new Float64Array(3);
  for(let i=0;i<10;i++){ const a=BONE[i]*(Tf*0.01)+i*1.3962634015954636, b=xsin((1+i*0.0904)*(Tf*0.0231)+i)*0.4;
    xf315(-1,0,0,mm(rz(b),ry(a)),o,0); out.push(f(o[0]),f(o[1]),f(o[2])); }
  return out; }
// engine vertex normals (0x34150 with flag 2, scene loader): the cross products of the faces' edges, not normalised (so weighted by face area),
// added up per vertex in face order as float32, then divided by the float32 length
export function vertexNormals(V,F){ const N=new Float32Array(V.length);
  for(let k=0;k<F.length;k+=3){ const a=3*F[k],b=3*F[k+1],c=3*F[k+2];
    const ux=f(V[b]-V[a]),uy=f(V[b+1]-V[a+1]),uz=f(V[b+2]-V[a+2]), vx=f(V[c]-V[a]),vy=f(V[c+1]-V[a+1]),vz=f(V[c+2]-V[a+2]);
    const x=f(vy*uz-vz*uy), y=f(vz*ux-vx*uz), z=f(vx*uy-vy*ux);
    for(const q of [a,b,c]){ N[q]+=x; N[q+1]+=y; N[q+2]+=z; } }
  for(let q=0;q<N.length;q+=3){ const l=f(Math.sqrt((N[q+1]*N[q+1]+N[q]*N[q])+N[q+2]*N[q+2])); if(l>0){ const r=1/l; for(let c=0;c<3;c++) N[q+c]*=r; } }
  return N; }
// vertex bend (0x24c6e..0x24d88): p = rest; for each bone c: w = (n.c*0.5 + 0.5)^32 (n = the engine's vertex normal), s = w*100, p += f(s*c) (float32 adds)
export function deform(rest,nrm,B,out){
  for(let j=0;j<nrm.length/3;j++){ let x=rest[3*j],y=rest[3*j+1],z=rest[3*j+2]; const nx=nrm[3*j],ny=nrm[3*j+1],nz=nrm[3*j+2];
    for(let c=0;c<10;c++){ const vx=B[3*c],vy=B[3*c+1],vz=B[3*c+2]; let w=((ny*vy+nx*vx)+nz*vz)*0.5+0.5; w*=w; w*=w; w*=w; w*=w; w*=w; const s=w*100;
      x=f(x+f(s*vx)); y=f(y+f(s*vy)); z=f(z+f(s*vz)); }
    out[3*j]=x; out[3*j+1]=y; out[3*j+2]=z; }
  return out; }
// face colour table, built by the init (0x24143..0x24272) with four gradients 0x43880 (part10.js's, here exported): all black, then
// (255, 80, 10) -> black over 0..127, black -> (255, 90, 10) over 128..227, (255, 90, 0) -> (255, 130, 20) over 228..255; 0x3f110 makes the material from it
// (equal to the table the items use: 256/256 entries, hook hk_it14.mjs)
const TABLE=(()=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[0,0,0],0,256); gradient(p,[255,80,10],[0,0,0],0,128); gradient(p,[0,0,0],[255,90,10],128,100);
  gradient(p,[255,90,0],[255,130,20],228,28); return p; })();
export class Part14{
  // d, fx: re/p14_export.py (the PNGs of CANDY.DAT; T = the 256x256 opacity table of row fn 0x82f07)
  constructor(d,fx,sched){ if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; ROWS14=sched.rows; } if(!d) return;
    let o=0; const cut=n=>fx.slice(o,o+=n), u32=n=>new Uint32Array(cut(4*n).buffer);
    const [bw,bh]=d.bg; this.bg={w:bw,h:bh,pitch:bw,d:u32(bw*bh)};
    const spr=([w,h])=>{ const q={w,h,d:u32(w*h)}; q.m=cut(w*h); return q; }; this.chk=spr(d.chk); this.logo_=spr(d.logo); this.T_=cut(65536);
    const M=d.mesh; this.faces=new Uint16Array(b64(M.f)); this.node=nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f)); this.table=TABLE;
    // Box01's rest vertices (3DS vertices, mesh matrix, keyframer pivot) and vertex normals: equal to the ones read from memory before (Session 31)
    this.rest=localVertices(new Float32Array(b64(M.v)),M.m.map(f),M.pivot.map(f)); this.nrm=vertexNormals(this.rest,this.faces);
    const R=Float32Array.from(this.node); R[12]=R[13]=R[14]=0; this.restN=xform(normals(this.rest,this.faces),normCols(R)); }
  // render time in frames: T = (t - start)*25 (double, object +8 = 224.94)
  T(k){ return (k*0.04-START)*25; }
  // camera (0x24e1c..0x24f21): view = rz(f(T*0.01)) * ry(f(sin(T*0.0081)*0.6)) * rx(f(cos(T*0.0061)*0.6)) * T(0, 0, T*0.1 + 250)
  // (order fitted: the only one of the 24 giving the hooked matrix on 744/744 frames)
  view(k){ const T=this.T(k); return mm(mm(mm(rz(T*0.01),ry(xsin(T*0.0081)*0.6)),rx(xcos(T*0.0061)*0.6)),trans(0,0,T*0.1+250)); }
  // 3D pass items (0x36250): the bent Box01, back faces kept and flagged, by depth bucket, last queued first in a bucket (as part 12)
  items(k,V){ const M=mm(this.node,mm(this.view(k),PROJ)), C=xform(V,M), Fc=this.faces, q=[];
    for(let j=0;j<Fc.length/3;j++){ const P=[0,1,2].map(i=>{const a=Fc[3*j+i];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:null,fl:0};});
      const r=faceOf(P,false,0,DEPTHK,true); if(r&&r.idx>=0&&r.idx<4096) q.push({idx:r.idx,n:q.length,j,vs:r.vs,back:r.back}); }
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n); return q; }
  // light index: face normals of the REST mesh (the bend does not update them: the normals of the bent mesh give 2146/2321 indices off at 5625,
  // the rest ones 0), turned by normCols(node rotation); light = third column of normCols(view)
  lightIdx(k){ const N=normCols(this.view(k)), L=[N[2],N[6],N[10]]; return lightIdx(this.restN,L); }
  draw3d(k,surf){ const V=deform(this.rest,this.nrm,bones(this.T(k)),new Float32Array(this.nrm.length)), LI=this.lightIdx(k,V), S={buf:surf,w:W,h:H,pitch:W};
    for(const it of this.items(k,V)) flatPoly(S,it.vs.map(v=>({x:v.sx,y:v.sy})),halfAddSpan(this.table[LI[it.j]]),it.back); }
  // fade state (object +0x10 start, +0x18 rate, doubles): the start call 0x24500 clears the rate; the event handler 0x254c0 on music position 0x2e00
  // sets +0x10 = that row's time (234.74 s, re/golden/rows.json) and +0x18 = 1/18 (double 0x3fac71c71c71c71c); events up to t are applied before the render
  fadeState(k){ let st=[START,0]; for(const [pos,time] of ROWS14){ if(time>k*0.04) break; if(pos===0x2e00) st=[time,1/18]; } return st; }
  // logo (0x25008..0x250e3): blogo1 centred ((512 - w)/2, (256 - h)/2) at opacity f(clamp((T - 50)*0.012, 0, 1)) (0x31030)
  logo(k,surf){ let a=(this.T(k)+-50)*0.012; a=0>=a?0:(1<=a?1:a); const L=this.logo_; sprite(surf,L,Math.trunc((W-L.w)/2),Math.trunc((H-L.h)/2),f(a),this.T_); }
  // fade (0x250e8..0x2544f) while the rate > 0: F = clamp(1 - (t - start)*rate, 0, 1), g = f(F*2); for i < 512
  // v = trunc((((((g - 0.5) + 0.1 sin(i*0.125 + T*0.1021)) + 0.1 cos(i*0.071 + T*0.0921)) + 0.1 cos(i*0.363 - T*0.1221)) + 0.1 sin(i*0.33 + T*0.1421))
  // + 0.1 sin(i*0.705 - T*0.0521))*255) clamped to 0..255, entry = v << 24 (alpha only); a 512x256 view of that row (pitch 0) blitted by 0x30bb0 (row fn [0x1078d4] = 0x82e05: dst*alpha >> 8 + src, src = 0)
  fade(k,surf){ const [T0,rate]=this.fadeState(k); if(!(rate>0)) return; const t=k*0.04, T=this.T(k);
    let F=1-(t-T0)*rate; F=0>=F?0:(1<=F?1:F); const g=f(F*2)+-0.5, A=T*0.1021, B=T*0.0921, C=T*0.1221, D=T*0.1421, E=T*0.0521, row=new Uint32Array(512);
    for(let i=0;i<512;i++){ const s1=xsin(i*0.125+A)*0.1, c2=xcos(i*0.071+B)*0.1, c3=xcos(i*0.363-C)*0.1, s4=xsin(i*0.33+D)*0.1, s5=xsin(i*0.705-E)*0.1;
      let v=Math.trunc(((((g+s1)+c2)+c3)+s4+s5)*255); v=v<=0?0:(v>=255?255:v); row[i]=(v<<24)>>>0; }
    for(let y=0;y<H;y++){ const o=y*W; for(let x=0;x<W;x++){ const a=row[x]>>>24, d=surf[o+x]; let r=0; for(let c=0;c<24;c+=8) r|=(((d>>>c&255)*a>>8)&255)<<c; surf[o+x]=r>>>0; } } }
  render(k,surf){ this.background(k,surf); this.draw3d(k,surf); this.logo(k,surf); this.fade(k,surf);
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // 1-pixel black border (as parts 12-13)
    return surf; }
  // 2D layer (0x24548..0x24a0d): scrollbg (128x128) blown up 4x by 0x2fd90 (stretch 0x2f8e0, copy row fn 0x826d7) centred at (2w, 2h + y),
  // y from trunc(T*1.6) with period 4h; then the checker columns
  background(k,surf){ const T=this.T(k), B=this.bg, S={w:W,h:H,pitch:W};
    for(let y=startY(Math.trunc(T*1.6),B.h,4*B.h);y<H;y+=4*B.h)
      stretchBlit(S,B,f(2*B.w),f(2*B.h+y),4,4,(start,u0,v0,du,dv,w,h)=>{ let v=v0>>>0;
        for(let yy=0;yy<h;yy++,v=(v+dv)>>>0){ const sr=(v>>>16)*B.pitch; let u=u0>>>0,dd=start+yy*W; for(let x=0;x<w;x++,dd++,u=(u+du)>>>0) surf[dd]=B.d[sr+(u>>>16)]; } });
    const C=this.chk;
    for(const [sp,x,op] of COLS) for(let y=startY(Math.trunc(T*sp),C.h,C.h);y<H;y+=C.h) sprite(surf,C,x,y,f(op),this.T_);
  }
}
