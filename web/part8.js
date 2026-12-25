// Part 8 (part object 7, vtable 0x106c24; frames 3705-3864, t = 148.14..154.54 s): flares.3ds meshes pulsing over kage.jpg, with
// manboy/walking/patt/magnet sprites. Frame function 0x21910, event handler 0x21c20 (rows 0x1d20 toggles the "walking" caption, 0x1d30 hides it).
// Read from the original's memory (re/p8_export.py): only the background (kage.jpg as the demo's own JPEG decoder leaves it). The other images are the
// PNGs the init loads (magnet, patt, manboy, walking); everything else is derived from flares.3ds or the code.
import {gradient} from './raster.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
import {mm,xform,faceOf,localVertices} from './te2rb.js';
import {normals,lightIdx} from './part3.js';
import {flatPoly,addSpan} from './raster.js';
import {nodeMatrix,blit} from './part7.js';
const f=Math.fround, W=512, H=256;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;}, sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const ry=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const trans=(x,y,z)=>{const m=mid();m[12]=x;m[13]=y;m[14]=z;return m;};              // 0x3ad80
const scale=s=>{const m=mid();m[0]=m[5]=m[10]=f(s);return m;};                        // 0x3ae90
// projection of this part's 3D context: diag(2.171875, 4.34375) (the value that makes the per-mesh matrices equal to the original's on 320/320; source not traced)
const PROJ=(()=>{const m=mid();m[0]=2.171875;m[5]=4.34375;return m;})();
const DEPTHK=f(4096/20000);   // depth bucket scale of this part's 3D context (the item order equals the original's at frames 3705-3706 with this value only, among those tried)
function normCols(M){const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
let ROWS8=[[0x1d20,151.34],[0x1d30,152.94]];   // music rows (re/golden/rows.json) the event handler 0x21c20 reacts to: 0x1d20 toggles flag +0x44, 0x1d30 clears it
const walking=(rows,t)=>{ let on=false; for(const [pos,time] of rows){ if(time>t) break; if(pos===0x1d20) on=!on; if(pos===0x1d30) on=false; } return on; };
// loop-free schedule by default; new Part8(d,fx,sched) with sched = schedule.js partSchedule(...) runs it on another one (Session 30)
export let START=148.14, FIRST_FRAME=3705, LAST_FRAME=3864;

// 0x21270: each vertex of the rest shape (x, y, z) is scaled by k = 0.6 + 0.6*max(0, A*B*C*D), with t = float32(dT*1.67) and
//   A = sin(y*0.4612 - t*0.412), B = sin(x*0.4312 + t*0.521), C = sin(z*0.3612 + t*0.492), D = sin((z+x)*0.2612 - t*0.312)
// (x87 at 53 bits: every step is a double operation; the product is formed as ((B*A)*C)*D); the result is stored as float32.
export function pulse(rest,t,out=new Float32Array(rest.length)){
  for(let i=0;i<rest.length;i+=3){
    const x=rest[i], y=rest[i+1], z=rest[i+2];
    const A=xsin(y*0.4612-t*0.412), B=xsin(x*0.4312+t*0.521), C=xsin(z*0.3612+t*0.492), D=xsin((z+x)*0.2612-t*0.312);
    const p=((B*A)*C)*D, k=0.6+(p>0?p:0)*0.6;
    out[i]=f(k*x); out[i+1]=f(k*y); out[i+2]=f(k*z);
  }
  return out;
}

// colour table 0, built by the init 0x213f0 with 0x43880 gradients (part10.js gradient): black, black -> (8, 14, 22) over 128..227, -> (8, 16, 26) over
// 228..255. Table 1 (0x215ab): the init keeps x = f(0.4) in a local and multiplies the floats 90, 100, 110, 140 (0x1017b9..0x1017c5) with it:
// black -> (44, 40, 36) over 128..227, -> (56, 56, 56) over 228..255. Both equal to the tables read from memory before (256/256 entries, Sessions 28, 31).
const TABLE0=(()=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[0,0,0],0,256); gradient(p,[0,0,0],[8,14,22],128,100); gradient(p,[8,14,22],[8,16,26],228,28); return p; })();
const X=f(0.4), [c90,c100,c110,c140]=[90,100,110,140].map(c=>f(X*c));
const TABLE1=(()=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[0,0,0],0,256); gradient(p,[0,0,0],[c110,c100,c90],128,100); gradient(p,[c110,c100,c90],[c140,c140,c140],228,28); return p; })();
export class Part8{
  constructor(d,fx,sched){ if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; ROWS8=sched.rows; }
    this.meshes=d.meshes.slice(0,2).map(M=>{ const local=localVertices(new Float32Array(b64(M.v)),M.m.map(f)), F=new Uint16Array(b64(M.f));
      return {name:M.name,local,f:F,node:nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f))}; });
    this.tables=[TABLE0,TABLE1];
    let o=0; const cut=n=>fx.slice(o,o+=n);
    this.bg=new Uint32Array(cut(W*H*4).buffer); this.manH=d.man_h; this.man=cut(W*d.man_h); this.pal=new Uint32Array(cut(1024).buffer);
    this.spr={}; for(const s of d.sprites){ const n=s.w*s.h; this.spr[s.key]={w:s.w,h:s.h,d:new Uint32Array(cut(4*n).buffer),m:cut(n)}; }
  }
  camera(k){ const dT=k*0.04-START; return mm(ry(f(dT*0.02381)),rx(f(dT*-0.281))); }   // 0x3abc0 x 0x3ab20 (0x3aa50)
  matrices(k){ const Wm=this.camera(k), Vp=mm(trans(0,0,130),PROJ);   // view: translate(0, 0, 130) (0x3ad80)
    return [mm(mm(this.meshes[0].node,Wm),Vp), mm(mm(this.meshes[1].node,mm(Wm,scale(2.2))),Vp)]; }
  items(k){ const dT=k*0.04-START, t=f(dT*1.67), Ms=this.matrices(k), q=[];
    this.meshes.forEach((m,mi)=>{ const V=pulse(m.local,t), C=xform(V,Ms[mi]);
      for(let j=0;j<m.f.length/3;j++){
        const P=[0,1,2].map(i=>{const a=m.f[3*j+i];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:null,fl:0};});
        const r=faceOf(P,false,0,DEPTHK); if(r&&r.idx>=0&&r.idx<4096) q.push({idx:r.idx,n:q.length,mi,j,V,vs:r.vs}); } });
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);
    return q; }
  // light: (0, 0, 1) through 0x3b090/0x3b170 of the camera rotation = the camera matrix's third column (0x315f0), given to 0x366d0
  light(k){ const M=this.camera(k); return [M[2],M[6],M[10]]; }
  render(k,surf){
    const dT=k*0.04-START, S={buf:surf,w:W,h:H,pitch:W};
    surf.set(this.bg);                                                         // 0x43480: copy of the background image
    // 0x30e30 (0x30cd0 with row fn 0x83155): the 8-bit image at (0, trunc((dT*25 - h) + 256)), dst = paddusb(dst, pal[index]) on all 4 bytes
    const y0=Math.trunc((dT*25-this.manH)+256), pal=this.pal;
    for(let y=Math.max(0,y0);y<Math.min(H,y0+this.manH);y++) for(let x=0;x<W;x++){
      const p=pal[this.man[(y-y0)*W+x]], i=y*W+x, d=surf[i]; let r=0;
      for(let q=0;q<32;q+=8) r|=Math.min(255,(d>>>q&255)+(p>>>q&255))<<q; surf[i]=r>>>0; }
    // 3D pass (0x36250): flat faces, additive span 0x83301 with the mesh's colour table at the face's light index (0x366d0: local normals of the
    // pulsed vertices turned by normCols of the node matrix, dotted with the light)
    const items=this.items(k), L=this.light(k), t=f(dT*1.67);
    const LI=this.meshes.map((m,mi)=>{ const R=Float32Array.from(m.node); R[12]=R[13]=R[14]=0; return lightIdx(xform(normals(pulse(m.local,t),m.f),normCols(R)),L); });
    for(const it of items) flatPoly(S,it.vs.map(v=>({x:v.sx,y:v.sy})),addSpan(this.tables[it.mi][LI[it.mi][it.j]]));
    // sprites 0x31030 (row fn A, opacity 1): the patt strip tiled down x = 497 from trunc(dT*-45) mod h, the [obj+0x3c] image at (0, 0),
    // the "walking" caption at (0, 256 - h) while flag +0x44 is set (row 0x1d20 toggles it, 0x1d30 clears it; 0 at the start)
    const pt=this.spr.s38, h=pt.h; let y=Math.trunc(dT*-45)%h; while(y+h>0) y-=h;
    for(;y<H;y+=h) blit(surf,pt,497,y);
    blit(surf,this.spr.s3c,0,0);
    if(walking(ROWS8,k*0.04)) blit(surf,this.spr.s40,0,H-this.spr.s40.h);
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // border cleared by the main loop
    return surf; }
}
