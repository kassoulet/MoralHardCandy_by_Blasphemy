// Part 12 (part object 11, vtable 0x106d24: init 0x257e0, render 0x26060, event 0x266d0; frames 4785-5304, t >= 191.34 s): glowsph.3ds,
// GeoSphere0 drawn as flat polygons (back faces too) under a matrix built by the render (no keyframes), over inout.jpg with a strip and sprites.
import {FT} from './grid.js';
import {reached} from './schedule.js';
import {localVertices,mm,xform,meshFace} from './te2rb.js';
import {flatPoly,halfAddSpan,affinePoly,addTextureSpan} from './raster.js';
import {nodeMatrix,blit} from './part7.js';
import {normals,lightIdx} from './part3.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
import {gradient} from './raster.js';
const f=Math.fround, W=512, H=256;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
export let START=191.34, FIRST_FRAME=4785, LAST_FRAME=5304;
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;}, sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const ry=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const rz=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;};   // 0x3ac60
const trans=(x,y,z)=>{const m=mid();m[12]=f(x);m[13]=f(y);m[14]=f(z);return m;};    // 0x3ad80
// projection diag(2/a, 2/b), (a, b) = the floats 0x3fe8ba2f, 0x3f68ba2f (1.8181818, 0.9090909) the init passes to 0x36160; far 1000 (0x36190)
export const PROJ=(()=>{const m=mid();m[0]=f(2/f(1.8181818));m[5]=f(2/f(0.9090909));return m;})();
const DEPTHK=f(4096/1000);
function normCols(M){const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
// event handler 0x266d0 (read): row 0x2700 sets byte +0x48 and the scroller start +0x5c = its row time; row 0x2900 sets +0x3c, clears +0x48 and
// sets the fade start +0x40 = its row time; rows 0x2510/0x2518/0x2600 move the sprite [+0x24] to (175, 150)/(95, 150)/(15, 150) (init: (15, 150)).
// Row times (loop-free schedule) = the values seen in the part object by a hook on 0x26060.
let T2700=200.94, T2900=210.54, R2700=[0x2700,T2700], R2900=[0x2900,T2900];   // times and rows
let POS=[[[0x2510,192.94],175],[[0x2518,193.74],95],[[0x2600,196.14],15]];   // [row, x]
// The init (0x25a0a..0x25e0c) builds a second mesh from GeoSphere0: for every edge (i, i+1) of every face, taken once (from the face whose
// neighbour across the edge comes later; neighbours = faces sharing the edge's two vertex positions), four new vertices a, b, 1.5*b, 1.5*a
// (uv copied from a and b; the engine stores v as 1 - v of the 3DS file) and two triangles (a, b, 1.5b), (a, 1.5b, 1.5a): a ring of fins around the sphere, drawn with the textured additive
// drawer (0x405c0 -> 0x40060). Node matrix: identity (the matrices hook sees M*PROJ alone). Per vertex the init also stores len = |v| and 1/len.
function fins(m){
  const V=m.local, F=m.f, nf=F.length/3, key=i=>V[3*i]+','+V[3*i+1]+','+V[3*i+2], owner=new Map();
  for(let j=0;j<nf;j++) for(let i=0;i<3;i++){ const a=key(F[3*j+i]),b=key(F[3*j+(i+1)%3]); owner.set(a+'|'+b,j); }
  const v=[],uv=[],fc=[];
  for(let j=0;j<nf;j++) for(let i=0;i<3;i++){ const a=F[3*j+i],b=F[3*j+(i+1)%3], nb=owner.get(key(b)+'|'+key(a));
    if(!(nb>j)) continue; const n=v.length/3;
    for(const [p,s] of [[a,1],[b,1],[b,1.5],[a,1.5]]){ for(let c=0;c<3;c++) v.push(f(V[3*p+c]*s)); uv.push(m.uv[2*p],f(1-m.uv[2*p+1])); }   // engine v = 1 - v (3DS)
    fc.push(n,n+1,n+2,n,n+2,n+3); }
  const rest=Float32Array.from(v), len=new Float32Array(rest.length/3), inv=new Float32Array(rest.length/3);
  for(let i=0;i<len.length;i++){ const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2], l=Math.sqrt((y*y+x*x)+z*z); len[i]=f(l); inv[i]=f(1/l); }
  return {rest,len,inv,uv:Float32Array.from(uv),f:Uint16Array.from(fc),node:mid()};
}
// render 0x26176 loop: each fin vertex scaled by k = 1 + (0.1*sin((x*0.042343 - y*0.02343) - tt*0.014) + 0.3*sin(y*0.06343 + tt*0.054))*((len - 100)*0.01),
// tt = f(dT*55): the inner vertices (len 100) stay, the outer ones (len 150) wave
export function deform(F,tt,out=new Float32Array(F.rest.length)){
  const R=F.rest;
  for(let i=0;i<F.len.length;i++){ const x=R[3*i],y=R[3*i+1],z=R[3*i+2];
    const s1=xsin((x*0.042343-y*0.02343)-tt*0.014)*0.1, s2=xsin(y*0.06343+tt*0.054);
    const k=(s1+s2*0.3)*((F.len[i]+-100)*0.01)+1;
    out[3*i]=f(k*x); out[3*i+1]=f(k*y); out[3*i+2]=f(k*z); }
  return out;
}
// face colour table, built by the init with three gradients 0x43880 (part10.js gradient): black over 0..255, black -> (240, 200, 170) over 128..227,
// (240, 200, 170) -> white over 228..255 (equal to the table read from memory in Session 27: 256/256 entries, Session 28)
const TABLE=(()=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[0,0,0],0,256); gradient(p,[0,0,0],[240,200,170],128,100); gradient(p,[240,200,170],[255,255,255],228,28); return p; })();
export class Part12{
  constructor(d,fx,sched){
    if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; const row=pos=>sched.rows.find(r=>r[0]===pos);   // another music schedule (schedule.js)
      R2700=row(0x2700); R2900=row(0x2900); T2700=R2700[1]; T2900=R2900[1]; POS=[[row(0x2510),175],[row(0x2518),95],[row(0x2600),15]]; }
    this.meshes=d.meshes.map(M=>({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f)),uv:new Float32Array(b64(M.uv)),f:new Uint16Array(b64(M.f)),node:nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f))}));
    this.fins=fins(this.meshes[0]);
    if(fx){ let o=0; const cut=n=>fx.slice(o,o+=n), u32=n=>new Uint32Array(cut(4*n).buffer), spr=(w,h)=>({w,h,d:u32(w*h),m:cut(w*h)});
      this.bg=u32(W*H); this.strip=spr(d.s28.w,d.s28.h); this.spr=spr(d.s24.w,d.s24.h);
      const F=d.font; this.font={chars:F.chars,spacing:F.spacing,space:F.space,line:F.line,glyphs:F.glyphs.map(([w,h])=>spr(w,h))};
      this.text=d.text; this.table=TABLE;   // (part12.json still carries the dumped table, unused: equal to TABLE)
      const T=d.tex; this.tex={w:T.w,h:T.h,mask:T.mask,d:u32(256*T.h)}; this.texSpan=addTextureSpan(this.tex.d,T.mask<<16); this.texScale=f(T.w*65536); }
  }
  // fade (render 0x26274): u = (t - T2900)*0.62 clamped to [0, 1] (0 before the row), fade = f(1 - cos(u*pi/2))
  fade(k){ const t=k*FT; if(!reached(R2900,t)) return 0; let u=(t-T2900)*0.62; u=0>=u?0:(1<=u?1:u); return f(1-xcos(u*1.5707963267948966)); }
  // matrix of the 3D pass: rx(dT*0.051) * ry(dT*-0.31) * rz(fade*-3) * T(10cos(dT*0.52) - 100, 15sin(dT*0.8) + 5cos(dT*-0.67), dT*8 + 300),
  // times T(fade*200, 0, fade*-150) (0x3aae0) once the fade is on
  view(k){ const dT=k*FT-START, fd=this.fade(k);
    let M=mm(mm(mm(rx(dT*0.051),ry(dT*-0.31)),rz(fd*-3)),trans(xcos(dT*0.52)*10+-100,xsin(dT*0.8)*15+xcos(dT*-0.67)*5,dT*8+300));
    if(reached(R2900,k*FT)) M=mm(M,trans(fd*200,0,fd*-150));
    return M; }
  matrices(k){ const Vp=mm(this.view(k),PROJ); return this.meshes.map(m=>mm(m.node,Vp)); }
  // items of the 3D pass, both meshes (GeoSphere0 first, then the fins), back faces kept and flagged; drawn by depth bucket, last queued first in a bucket
  items(k){ const Vp=mm(this.view(k),PROJ), q=[], Fn=this.fins;
    const list=[[this.meshes[0].local,this.meshes[0].f,null,mm(this.meshes[0].node,Vp)],[deform(Fn,f((k*FT-START)*55)),Fn.f,Fn.uv,Vp]];
    list.forEach(([V,Fc,UV,M],mi)=>{ const C=xform(V,M);
      for(let j=0;j<Fc.length/3;j++){
        const r=meshFace(C,Fc,j,UV,false,0,DEPTHK,true); if(r&&r.idx>=0&&r.idx<4096) q.push({idx:r.idx,n:q.length,mi,j,vs:r.vs,back:r.back}); } });
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);
    return q; }
  // light index (0x347e0, recomputed each frame): face normals turned by normCols of the node matrix, light = third column of normCols(view)
  lightIdx(k){ const N=normCols(this.view(k)), L=[N[2],N[6],N[10]]; return this.meshes.map(m=>{ const R=Float32Array.from(m.node); R[12]=R[13]=R[14]=0; return lightIdx(xform(normals(m.local,m.f),normCols(R)),L); }); }
  // text writer 0x2e760 (font object: charset, glyph sprites, spacing +8, space width +0xc, line height +0x10): ' ' advances by the space width,
  // '\n' goes down a line and back to x0, a character not in the charset is skipped; a glyph is drawn (0x31030, opacity 1) when x + w > 0, then
  // x = max(x, x + w + spacing); once x reaches the surface width the rest of the line is skipped
  write(surf,str,x0,y){ const F=this.font; let x=x0;
    for(let i=0;i<str.length;i++){ const c=str[i];
      if(c===' '){ x+=F.space; continue; }
      if(c==='\n'){ y+=F.line; x=x0; continue; }
      const gi=F.chars.indexOf(c); if(gi<0) continue; const g=F.glyphs[gi];
      if(g.w+x>0) blit(surf,g,x,y);
      const nx=g.w+x+F.spacing; x=x>nx?x:nx;
      if(x>=W) while(i+1<str.length&&str[i+1]!=='\n') i++; } }
  // one frame k into surf: background copy (0x43480), strip [+0x28] tiled down x = 444 with period h + 12 from trunc(dT*26) mod (h + 12) (lowered
  // until it starts above the top), the 3D pass (0x36250: depth buckets, back faces kept, flat fill through the material's colour table),
  // the greetings text while byte +0x48 (from row 0x2700 until row 0x2900: at x = 136, y = trunc(f(256 + f((t - T2700)*-85)))), the sprite [+0x24]
  // at the position set by the event handler, 1-pixel black border
  render(k,surf){
    const t=k*FT, dT=t-START, S={buf:surf,w:W,h:H,pitch:W};
    surf.set(this.bg);
    const sp=this.strip, per=sp.h+12; let y=Math.trunc(dT*26)%per; while(sp.h+y>0) y-=per;
    for(;y<H;y+=per) blit(surf,sp,444,y);
    const LI=this.lightIdx(k)[0];
    for(const it of this.items(k)){
      if(it.mi===0) flatPoly(S,it.vs,halfAddSpan(this.table[LI[it.j]]),it.back);   // span 0x834ce
      else { const v=it.vs.map(v=>({x:v.sx,y:v.sy,u:v.uv[0],v:v.uv[1]}));   // 0x405c0: fan of triangles from vertex 0
        for(let i=0;i+2<v.length;i++) affinePoly(S,[v[0],v[i+1],v[i+2]],this.texScale,this.texSpan,it.back); } }
    if(reached(R2700,t)&&!reached(R2900,t)){ const d=t-T2700; this.write(surf,this.text,Math.trunc(f(136+f(d*0))),Math.trunc(f(256+f(d*-85)))); }
    let px=15; for(const [row,x] of POS) if(reached(row,t)) px=x; blit(surf,this.spr,px,150);
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;
    return surf; }
}
