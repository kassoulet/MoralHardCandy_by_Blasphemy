// Part 11 (part object 10, vtable 0x106d64: init 0x26b50, render 0x26ec0, event 0x27740; frames 4625.., t >= 184.94 s): cigar.3ds, Box01 drawn
// as flat polygons with anti-aliased wire edges, plus a flare sprite on each of its vertices (object +0x44 of class 0x26970, drawer 0x26940).
// Frames 4625-4784 exact vs the recompile (tools/portvsrc.mjs RC part11 4625 4784).
import {gradient} from './raster.js';
import {hermite,viewMatrix,localVertices,mm,xform,faceOf,wire} from './te2rb.js';
import {flatPoly,addSpan,addSat,stretchBlit} from './raster.js';
import {nodeMatrix} from './part7.js';
import {normals,lightIdx} from './part3.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
// loop-free schedule by default (re/golden/rows.json); new Part11(d,fx,sched) with sched = schedule.js partSchedule(...) runs it on another one (Session 30)
export let START=184.94, FIRST_FRAME=4625, LAST_FRAME=4784;
// projection of the 3D pass: diag(2/a, 2/b) with (a, b) = (3.3333333, 1.6666666), the floats the init passes to 0x36160
export const PROJ=(()=>{const m=new Float32Array(16);m[0]=f(2/f(3.3333333));m[5]=f(2/f(1.6666666));m[10]=m[15]=1;return m;})();
const DEPTHK=f(4096/20000);   // far distance 20000 (init: 0x36190 with 20000.0)
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;}, sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const rz=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;};   // 0x3ac60 (assumed z rotation)
function normCols(M){const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
// values the event handler 0x27740 leaves in the part object, observed by a hook on 0x26ec0 over 4625-4784 (the handler is not transcribed):
// [first frame, value]: +0x14 flash start (float32 of the row time; +0x10 = 1.0 on every frame), +0x1c sortcirk start (+0x18 = 0 before frame 4646, 1.0 from it);
// the double +0x50 (bluedot grid rate) stays 0, so the grid branch is never taken
let F14=[[4625,184.94],[4664,186.54],[4704,188.14],[4744,189.74]].map(([k,v])=>[k,f(v)]);
let F1C=[[4646,185.84],[4686,187.44],[4726,189.04],[4766,190.64]].map(([k,v])=>[k,f(v)]);
// Session 30, the handler 0x27740 read: positions 0x2400/0x2410/0x2420/0x2430 set +0x10 = 1.0, +0x14 = f(time); 0x2409/0x2419/0x2429/0x2439 set
// +0x18 = 1.0, +0x1c = f(time); on 0x2400, when its counter +0x58 (double, += 1 each time) is 2.0, +0x50 = 70.0 and +0x48 = time: the bluedot grid
// branch then runs (sprites(), GRID = that time). That happens only on the loop schedule (0x2400 is replayed).
const firstFrame=t=>{ let k=Math.ceil(t/0.04); while(k>0&&(k-1)*0.04>=t) k--; while(k*0.04<t) k++; return k; };
export let GRID=Infinity;
function fromRows(rows){ const a=[],b=[]; let n=0;
  for(const [pos,time] of rows){ if((pos&0xff0f)===0x2400&&(pos&0xf0)<=0x30) a.push([firstFrame(time),f(time)]); if((pos&0xff0f)===0x2409&&(pos&0xf0)<=0x30) b.push([firstFrame(time),f(time)]);
    if(pos===0x2400){ if(n===2) GRID=time; n++; } }
  return [a,b]; }
const at=(L,k)=>{ let v=null; for(const [k0,x] of L) if(k>=k0) v=x; return v; };
const W=512, H=256;
// row fn A (opacity 1): dst = ((dst*sa)>>8) + src per byte (wrapping); row fn B (0x82f07): dst = ((dst*T[op][sa])>>8) + ((src*op)>>8)
export function sprite(surf,sp,x,y,o,T){
  const op=Math.trunc(f(o*256)), A=o>=1||op>=255;
  for(let yy=Math.max(0,y);yy<Math.min(H,y+sp.h);yy++) for(let xx=Math.max(0,x);xx<Math.min(W,x+sp.w);xx++){
    const j=(yy-y)*sp.w+xx-x; if(!sp.m[j]) continue; const s=sp.d[j], sa=s>>>24, i=yy*W+xx, d=surf[i], w=A?sa:T[op*256+sa]; let r=0;
    for(let c=0;c<24;c+=8) r|=((((d>>>c&255)*w>>8)+(A?(s>>>c&255):((s>>>c&255)*op>>8)))&255)<<c; surf[i]=r>>>0; }
}
// face colour table, built by the init with three gradients 0x43880 (part10.js gradient): black over 0..255, black -> (255, 160, 0) over 64..227,
// (255, 160, 0) -> (255, 220, 10) over 228..255 (equal to the table read from memory in Session 26: 256/256 entries, Session 28)
const TABLE=(()=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[0,0,0],0,256); gradient(p,[0,0,0],[255,160,0],64,164); gradient(p,[255,160,0],[255,220,10],228,28); return p; })();
export class Part11{
  // d = part11.json, fx = inflated part11_fx.bin (images read from the original's memory: re/p11_export.py)
  // blue = assets/part11_bluedot.json (re/p11_bluedot.py), the grid sprite [obj+0x2c]; only drawn once the grid is on (loop schedule)
  constructor(d,fx,sched,blue){ if(blue) this.blue={w:blue.w,h:blue.h,d:new Uint32Array(b64(blue.d)),m:new Uint8Array(b64(blue.m))}; if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; [F14,F1C]=fromRows(sched.rows); }
    this.cam=d.cam;
    if(fx){ let o=0; const cut=n=>fx.slice(o,o+=n), u32=n=>new Uint32Array(cut(4*n).buffer);
      this.bg=u32(W*H); this.flare={w:41,h:43,pitch:41,d:u32(41*43)}; this.spr={};
      for(const key of ['s24','s28','s30']){ const S=d.sprites[key], n=S.w*S.h; this.spr[key]={w:S.w,h:S.h,d:u32(n),m:cut(n)}; }
      this.T=cut(65536); this.table=TABLE; }   // (part11.json still carries the dumped table, unused: equal to TABLE)
    this.ramp=new Uint32Array(256); for(let i=0;i<256;i++){ const c=Math.min(255,Math.trunc(f(0.1)*i)); this.ramp[i]=((c<<16|c<<8|c)&0xfefeff)>>>0; }   // 0x2fe70(0.1, 0.1, 0.1)
    this.meshes=d.meshes.map(M=>({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f)),f:new Uint16Array(b64(M.f)),node:nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f)),edges:new Uint8Array(b64(M.ff))}));   // wire edges: the 3DS face flags (bits 0-2), as te2rb; the init does not call 0x36690, so no crease masks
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
  // te2rb-style flash (render 0x27186..0x274d0) with fade = clamp(1 - (t - f[+0x14])*f[+0x10], 0, 1) (f[+0x10] = 1): entry i of a 256-entry grey table =
  // trunc(trunc(clamp(((((f(fade)*1.3 + 0.1*A) + 0.1*B) + 0.1*C) + 0.1*D) + 0.1*E)*255) * 0.22) with A..E the te2rb sines; stretched over the surface (0x2fdb0)
  flash(surf,k){ const t=k*0.04, dT=t-START, x=1-(t-at(F14,k))*1, fade=f(x<=0?0:x>=1?1:x), P=[8.521,9.331,24.5421,28.5621,10.4721].map(c=>dT*c), pal=new Uint32Array(256);
    for(let i=0;i<256;i++){
      const e=[xsin(i*0.075+P[0]),xcos(i*0.213-P[1]),xcos(i*2.178-P[2]),xsin(i*2.805+P[3]),xsin(i*4.23-P[4])].map(v=>0.1*v);
      let v=((((fade*1.3+e[0])+e[1])+e[2])+e[3])+e[4]; v=Math.trunc(v*255); v=v<=0?0:v>=255?255:v; const g=Math.trunc(v*0.22); pal[i]=(g<<16|g<<8|g)>>>0; }
    stretchBlit({w:W,h:H,pitch:W},{w:1,h:256,pitch:1},256,128,512,1,(start,u0,v0,du,dv,w,h)=>{ let v=v0>>>0;
      for(let y=0;y<h;y++,v=(v+dv)>>>0){ const sr=v>>>16; let u=u0>>>0,d=start+y*W; for(let x=0;x<w;x++,d++,u=(u+du)>>>0) surf[d]=addSat(surf[d],pal[sr+(u>>>16)]); } }); }
  // 2D layer after the flash: skriver1 tiled along x (y = -28) at opacity clamp(0.5 - cos(dT*0.4)*0.3, 0, 1), from trunc(dT*127) mod w lowered while
  // x + w > 0; belien at (trunc(min(max(0, (dT - 5)*30) + 40, 340)), 100); sortcirk at (0, 0) while f[+0x18] with opacity f(v*0.7), v = f(1 - (t - f[+0x1c])), v > 0
  sprites(surf,k){ const t=k*0.04, dT=t-START, T=this.T;
    let o=0.5-xcos(dT*0.4)*0.3; o=f(o<=0?0:o>=1?1:o);
    const sk=this.spr.s24, w=sk.w; let x=Math.trunc(dT*127)%w; while(w+x>0) x-=w;
    for(;x<W;x+=w) sprite(surf,sk,x,-28,o,T);
    let u=(dT+-5)*30; if(!(0<=u)) u=0; u+=40; sprite(surf,this.spr.s28,Math.trunc(u>=340?340:u),100,1,T);
    // bluedot grid (0x275f8), once the handler has set +0x50 = 70 and +0x48 = GRID: y0 = chop(200 - (t - GRID)*70), cell (j, m) for j < 29, m < 5
    // at (x, y) = (60 + 29m, y0 + 29j) when j + m is even, opacity 1 (0x31030: ebx = x, ecx = y)
    if(t>=GRID&&this.blue){ const y0=Math.trunc(200-(t-GRID)*70); for(let j=0;j<29;j++) for(let m=0;m<5;m++) if(!((j+m)&1)) sprite(surf,this.blue,60+29*m,y0+29*j,1,T); }
    const c=at(F1C,k); if(c!==null){ const v=f(1-(t-c)*1); if(0<v) sprite(surf,this.spr.s30,0,0,f(v*0.7),T); } }
  // one frame k into surf (Uint32Array 512x256): background copy (0x43480), faces in face order (0x3fd20: additive flat fill 0x3fd50 + AA wire edges
  // with ramp 0.1), flares (0x26940 -> 0x2fdb0, nearest texel, saturated add), flash, sprites, 1-pixel black border
  render(k,surf){
    surf.set(this.bg); const S={buf:surf,w:W,h:H,pitch:W}, LI=this.lightIdx(k)[0];
    for(const it of this.items(k)){ flatPoly(S,it.vs.map(v=>({x:v.sx,y:v.sy})),addSpan(this.table[LI[it.j]])); wire(it.vs,this.ramp,surf); }
    const F=this.flare, fl=this.flares(k);
    for(let i=0;i<fl.length;i+=3) stretchBlit({w:W,h:H,pitch:W},F,fl[i],fl[i+1],fl[i+2],fl[i+2],(start,u0,v0,du,dv,w,h)=>{ let v=v0>>>0;
      for(let y=0;y<h;y++,v=(v+dv)>>>0){ const sr=(v>>>16)*F.pitch; let u=u0>>>0,d=start+y*W; for(let x=0;x<w;x++,d++,u=(u+du)>>>0) surf[d]=addSat(surf[d],F.d[sr+(u>>>16)]); } });
    this.flash(surf,k); this.sprites(surf,k);
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;
    return surf; }
  matrices(k){ const Vp=mm(this.view(k),PROJ); return this.meshes.map(m=>mm(m.node,Vp)); }
}
