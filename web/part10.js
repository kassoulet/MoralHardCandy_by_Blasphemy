// Part 10 (part object 9, vtable 0x106d94: init 0x278b0, render 0x27cf0, event 0x284b0; frames 4145.., t >= 165.74 s): volum.3ds, a camera flight
// through a textured tunnel with glowing pipes. In the player; 479/479 frames exact vs the recompile (tools/portvsrc.mjs RC part10 4145 4623).
// Render 0x27cf0: dT = t - start, fr = float(dT*35); 0x36480 keyframes; 0x36810 view of camera03 (chosen by the init); light (0, 0, 1) through
//   0x3b090/0x3b170/0x315f0 of the view; then two 0x36250 passes into a 512x256 render context of class 0x3c0a0 (object +0x48), not the
//   usual 3D context: pass 1 with every mesh but Loft05 (0x35fd0/0x31fe0 mesh flag +0x10, context byte +0x428 = 1), pass 2 Loft05 alone
//   (+0x428 = 0); then a 256-entry gradient palette (0x43770/0x43880) into the context (+0x24), +0x424 = 4.0, 0x3d520 with span fn 0x71020
//   and 0x3e6f0 onto the surface; then 2D sprites (cirkel*, babs2b/sugarlov/belien, flotnavn captions) driven by the event flags.
import {FT} from './grid.js';
import {reached} from './schedule.js';
import {hermite,viewMatrix,localVertices,mm,xform,meshFace} from './te2rb.js';
import {normals,lightIdx} from './part3.js';
import {nodeMatrix,blit} from './part7.js';
import {flash} from './te2rbfx.js';
import {insertPolygon,insertVolumePolygon} from './sbuffer.js';
import {gradient,addSat,scale3,wrapAdd3} from './raster.js';
import {sprite} from './part11.js';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
// loop-free schedule by default (re/golden/rows.json); new Part10(d,fx,tex,sched) with sched = schedule.js partSchedule(...) runs it on another one (Session 30)
export let START=165.74, FIRST_FRAME=4145, LAST_FRAME=4623;   // parts.json: 165.74..184.94 s; a hook saw 0x27cf0 called on every frame 4145-4623
// projection of the 3D pass: diag(2/a, 2/b) with (a, b) = (1.8181818, 0.9090909), the two floats the init passes to 0x36160 (scene +0x24/+0x28), read in 0x36250
export const PROJ=(()=>{const m=new Float32Array(16);m[0]=f(2/f(1.8181818));m[5]=f(2/f(0.9090909));m[10]=m[15]=1;return m;})();
// event rows (handler 0x284b0, times from the rows the hook saw): 0x2110 sets the scroll sprite flag +0x20 (time +0x24) and, with 0x2210/0x2300/0x2310/
// 0x2320/0x2330, the effect flag +0x2c (time +0x30); 0x2210 clears +0x20
let ROWS10=[[0x2110,170.54],[0x2210,175.34],[0x2300,178.54],[0x2310,180.14],[0x2320,181.74],[0x2330,183.34]];   // [position, row time] of the rows it acts on
const FX_ROWS=new Set([0x2110,0x2210,0x2300,0x2310,0x2320,0x2330]);
// handler 0x284b0 (read in Session 30): 0x2110 sets the scroll flag +0x20 and its time +0x24 only if the flag is clear; 0x2210 clears it
// cirkel overlay state (handler 0x284b0): +0x50 = (+0x50 + 1) % 4 on every row % 4 == 0; on the second 0x2210: +0x54 = 0.4, +0x50 = 0, +0x5c = time
function cirkelState(t){ let c=0, n=0, rate=0, t0=0; for(const row of ROWS10){ if(!reached(row,t)) break; const [pos,time]=row; if(((pos&0xff)&3)===0) c=(c+1)&3; if(pos===0x2210){ if(n===1){ rate=0.4; c=0; t0=time; } n++; } } return {c,rate,t0}; }
// third 0x2300 (handler: +0x78 counter): +0x84 = 0.048, +0x7c = time
function spriteState(t){ let n=0, rate=0, t0=0; for(const row of ROWS10){ if(!reached(row,t)) break; const [pos,time]=row; if(pos===0x2300){ if(n===2){ rate=0.048; t0=time; } n++; } } return {rate,t0}; }
function handler(t){ let scroll=null, fx=null; for(const row of ROWS10){ if(!reached(row,t)) break; const [pos,time]=row; if(pos===0x2110&&scroll===null) scroll=time; if(pos===0x2210) scroll=null; if(FX_ROWS.has(pos)) fx=time; } return {scroll,fx}; }
const DEPTHK=f(4096/7000), TWO=/^(yver|yverarm0[1-5]|Loft05)$/;
function normCols(M){const S=new Float32Array(16);S[15]=1; for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
// 0x3d520: draws the context's per-row span lists (an S-buffer, filled by the item functions 0x3c2d0/0x3d790) onto the 512x256 surface.
// Row y: spans in list order, each {x0, x1, uz, vz, iz, duz, dvz, diz, mat} (sbuffer.js); the gaps before/between/after spans get the
// colour bg (0x071020, the render's ebx) via 0x83a70; a span is drawn in pieces of at most 16 pixels with u, v exact at the piece ends
// (u = (u/z) * K / (1/z), K = float32(texture width * 65536)) and linear inside (0x83540: 16.16 steps, texel ((u & m) >>> 14 | (v & m) >>> 6) bytes,
// m = mask << 16, a 256x256 texture for mask 255). Rounding: fistp at the demo's CW (round to nearest even).
const RECIP=[0,1,0.5,1/3,0.25,0.2,1/6,1/7,0.125,1/9,0.1,1/11,1/12,1/13,1/14,1/15,0.0625].map(f);   // float table 0x107a94
const rne=x=>{const r=Math.round(x);return (r-x===0.5&&r%2!==0)?r-1:r;};
export function drawSpans(surf,W,H,rows,tex,bg){
  for(let y=0;y<H;y++){ let x=0; const row=y*W;
    for(const s of rows[y]){ const {x0,x1}=s; if(!tex[s.mat]) continue;   // a guard: every material met on both schedules has its texture
      if(x0-x>0) surf.fill(bg,row+x,row+x0);
      x=x1; let n=x1-x0; if(n<=0) continue;
      const T=tex[s.mat], K=f(T.w*65536), mask=(T.mask<<16)>>>0, duz=s.duz, dvz=s.dvz, diz=s.diz; let uz=s.uz, vz=s.vz, iz=s.iz, dst=row+x0;
      let u0=f(uz*(K/iz)), v0=f(vz*(K/iz));
      while(n>0){ const c=Math.min(n,16);
        const izn=iz+c*diz, uzn=uz+c*duz, vzn=vz+c*dvz; iz=f(izn); const q=K/iz;
        const u1=uzn*q, v1=vzn*q; uz=f(uzn); vz=f(vzn);
        let ui=rne(u0)|0, vi=rne(v0)|0; const du=rne((f(u1)-u0)*RECIP[c])|0, dv=rne((f(v1)-v0)*RECIP[c])|0;
        for(let i=0;i<c;i++){ surf[dst+i]=T.d[(((ui&mask)>>>14)|((vi&mask)>>>6))>>>2]; ui=(ui+du)|0; vi=(vi+dv)|0; }
        u0=f(u1); v0=f(v1); dst+=c; n-=c; } }
    if(W-x>0) surf.fill(bg,row+x,row+W); }
}
// 0x3e6f0: the light volumes. The context keeps two more span lists per row, the front (+0x14) and back (+0x18) spans of the volume meshes; for each
// span the depth d = G/(1/z) (G = f(scene+0x30 * (ctx+0x424 * 65536))) is stepped like u in 0x3d520 (pieces of 16, endpoint at min(n-1, 16),
// round to nearest) and subtracted (front) or added (back) into a 16-bit buffer, i.e. the buffer holds the thickness of the volumes along each
// pixel's ray; then along every back span the surface gets paddusb(pal[clamp(thickness, 0, 255)]) (0x83259, MMX; 0x831f3 without MMX, not used:
// byte [0x10c7e7] = 1) and the buffer is zeroed there.
function stepDepth(buf,base,sp,G,sign){
  const {x0,x1,diz}=sp; let n=x1-x0, iz=sp.iz; if(n<=0) return; let a=f(G/iz), p=base+x0;
  while(n>0){ const c=Math.min(n,16), b16=Math.min(n-1,16); iz=f(b16*diz+iz); const b=f(G/iz);
    let acc=rne(a)|0; const step=rne((b-a)*RECIP[b16])|0; n-=c; a=b;
    for(let i=0;i<c;i++,p++){ buf[p]=(buf[p]+sign*(acc>>16))<<16>>16; acc=(acc+step)|0; } }
}
export function lightVolumes(surf,W,H,front,back,pal,G,buf=new Int16Array(W*H)){
  for(let y=0;y<H;y++) for(const sp of front[y]) stepDepth(buf,y*W,sp,G,-1);
  for(let y=0;y<H;y++) for(const sp of back[y]) stepDepth(buf,y*W,sp,G,1);
  for(let y=0;y<H;y++) for(const {x0,x1} of back[y]) for(let i=y*W+x0;i<y*W+x1;i++){ const v=buf[i]; if(v>0){ surf[i]=addSat(surf[i],pal[v>255?255:v]); } buf[i]=0; }   // pal[0] = 0: nothing to add
  return buf;
}
// the light-volume palette, rebuilt by the render each frame with the same constants: black -> (255, 156, 30) over 0..127, then -> (255, 240, 180) over 128..255
export const VOLPAL=(()=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[255,156,30],0,128); gradient(p,[255,156,30],[255,240,180],128,128); return p; })();
// the engine stores v as 1 - v of the 3DS file
const engineUV=uv=>{ const o=uv.slice(); for(let i=1;i<o.length;i+=2) o[i]=f(1-o[i]); return o; };
// the four cirkel sprites cover the screen: part11.js sprite() at (0, 0) over the list of their drawn pixels (index and colour) instead of testing the mask everywhere
const drawnPixels=s=>{ const at=Uint32Array.from(s.m.keys()).filter(i=>s.m[i]); return {at,d:at.map(i=>s.d[i])}; };
function fullSprite(surf,sp,o,T){ const {at,d}=sp, n=at.length, op=Math.trunc(f(o*256));
  if(o>=1) for(let j=0;j<n;j++){ const s=d[j], i=at[j]; surf[i]=wrapAdd3(scale3(surf[i],s>>>24),s); }
  else for(let j=0,row=op*256;j<n;j++){ const s=d[j], i=at[j]; surf[i]=wrapAdd3(scale3(surf[i],T[row+(s>>>24)]),scale3(s,op)); } }
export class Part10{
  // tex = {list: part10_tex.json, bin: Uint32Array of part10_tex.bin}: the materials' textures, read from the original's memory (tools/hk_p10tex.mjs)
  // cirkel = inflated assets/part10_cirkel.bin (re/p10_cirkel.py): the four overlay sprites [obj+0x38..0x44] and the opacity table T
  // spr = assets/part10_sprites.json (re/p10_sprites.py): [obj+0x70] sugarlov, [obj+0x74] belien
  constructor(d,fx,tex,sched,cirkel,spr){
    if(spr){ const S=o=>({w:o.w,h:o.h,d:new Uint32Array(b64(o.d)),m:new Uint8Array(b64(o.m))}); this.s70=S(spr.s70); this.s74=S(spr.s74); }
    if(cirkel){ let o=0; const cut=n=>cirkel.slice(o,o+=n); this.cirk=[0,1,2,3].map(()=>({w:512,h:256,d:new Uint32Array(cut(4*512*256).buffer),m:cut(512*256)})).map(drawnPixels); this.T=cut(65536); }
    if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; ROWS10=sched.rows; }
    this.cam=d.cam;
    this.matOf=[]; this.tex=[];
    if(tex) tex.list.forEach((m,i)=>{ this.tex[i]={w:m.w,h:m.h,mask:m.mask,d:tex.bin.subarray(m.off,m.off+m.n)}; for(const mi of m.meshes) this.matOf[mi]=i; });
    if(d.sprite&&fx){ const n=d.sprite.w*d.sprite.h; this.sprite={w:d.sprite.w,h:d.sprite.h,d:new Uint32Array(fx.slice(0,4*n).buffer),m:fx.slice(4*n,5*n)}; }   // scroll sprite [obj+0x1c], read from memory (re/p10_export.py)
    this.meshes=d.meshes.map(M=>({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f),(M.pivot[0]||M.pivot[1]||M.pivot[2])?M.pivot.map(f):null),f:new Uint16Array(b64(M.f)),
      node:nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f)),uv:engineUV(M.uv?new Float32Array(b64(M.uv)):new Float32Array(M.v.length))}));   // one key per track in volum.3ds: static node matrices
    // local vertices: te2rb localVertices with the keyframer pivot (nonzero on vægge01..03, wall2_01..05)
    // light index per face: local normals turned by normCols(node), fixed light (1, 0, 0) set by the init (0x366d0); the render's 0x315f0 light is not passed on
    for(const m of this.meshes){ const R=Float32Array.from(m.node); R[12]=R[13]=R[14]=0; m.li=lightIdx(xform(normals(m.local,m.f),normCols(R)),[1,0,0]); }
  }
  // 0x36810: the te2rb camera code on Camera03 (hermite on position, target and roll keys; the roll track has 3 keys)
  view(k){ const fr=f((k*FT-START)*35), c=this.cam; return viewMatrix(hermite(c.pos,fr,3),hermite(c.tgt,fr,3),hermite(c.roll,fr,1)[0]); }
  // per mesh: node * (view * projection), the matrix 0x31690 transforms its local vertices with
  matrices(k){ const Vp=mm(this.view(k),PROJ); return this.meshes.map(m=>mm(m.node,Vp)); }
  // 2D layer after the 3D (render 0x27f73..): the 1024x256 sprite [obj+0x1c] at x = trunc((t - t_2110)*35 - 512), y = 0, opacity 1 (0x31030) while +0x20;
  // the sine-table effect (0x43370 views + 0x2fdb0) while +0x2c and f((t - t_row)*1.2) < 1. The four cirkel sprites (+0x38.., opacity by the counter +0x50)
  // and the sprites +0x70/+0x74 are never drawn in this run (their gates +0x54/+0x84 stay 0 or out of range: no 0x31030 call seen by the hook over 4145-4623).
  overlay(k){ const t=k*FT, out=[];
    const h=handler(t), tr=h.fx;
    if(h.scroll!==null) out.push({spr:'1c',x:Math.trunc((t-h.scroll)*35+-512),y:0});
    if(tr!==null&&f((t-tr)*1.2)<1) out.push({fx:tr});
    return out; }
  // the sine-table effect of overlay(): the same code as te2rb's flash (te2rbfx.js flash: 256-entry grey table from the 5-term sin/cos sum,
  // 0x43370 1x256 view, 0x2fdb0 stretch with saturated add over the surface), with dT = t - 165.74 and fade = f((t - t_row)*1.2)
  sprites(k,surf){ for(const o of this.overlay(k)) if(o.spr) blit(surf,this.sprite,o.x,o.y); }   // 0x31030 at opacity 1 (part7.js blit)
  effect(k,surf){ const t=k*FT; for(const o of this.overlay(k)) if(o.fx!==undefined) flash(surf,t-START,f((t-o.fx)*1.2)); }
  // render branch 0x2823a, after the flash: v = min((t - t0)*rate, 1), o = f(v); if o > 0, cirkel i at (0, 0) with opacity f(o*(i == counter ? 1 : 0.2)) (0x31030)
  cirkels(k,surf){ if(!this.cirk) return; const t=k*FT, C=cirkelState(t); let v=(t-C.t0)*C.rate; if(!(1>v)) v=1; const o=f(v); if(!(o>0)) return;
    for(let i=0;i<4;i++) fullSprite(surf,this.cirk[i],f(o*(i===C.c?1.0:0.2)),this.T); }
  // render branch 0x282c7: o = f(clamp((t - t0)*rate, 0, 1)); if o != 0: [+0x70] centred at (256 - w/2, 128 - h/2) with opacity o, then [+0x74] at
  // (40, chop(350 - (t - t0)*50)) while that is >= 100, else at y = 100, opacity 1
  latesprites(k,surf){ if(!this.s70||!this.T) return; const t=k*FT, S=spriteState(t); let w=(t-S.t0)*S.rate; w=0>=w?0:(1<=w?1:w); const o=f(w); if(o===0) return;
    const a=this.s70; sprite(surf,a,256-Math.trunc(a.w/2),128-Math.trunc(a.h/2),o,this.T);
    const y=350-(t-S.t0)*50; sprite(surf,this.s74,40,100<=y?Math.trunc(y):100,1,this.T); }
  // the face items of the two 0x36250 passes into the 0x3c0a0 context: pass 0 = every mesh but Loft05 (items drawn by 0x3c2d0), pass 1 = Loft05 alone
  // (items drawn by 0x3d790). te2rb face code (cull/clip/project, u/z v/z 1/z with v' = 1 - v), depth bucket scale 4096/7000 (0x36190(7000)); back faces
  // are kept, flagged (item +0x30), on the meshes the init passes to 0x322f0(1) (yver, yverarm01..05, Loft05) and dropped elsewhere; items are drawn
  // front to back (bucket 4095 first; within a bucket the last queued first).
  // Checked against the original's 0x3c2d0/0x3d790 calls on 4145-4623: the item lists are equal (values and order) on 479/479 frames.
  // one frame k into surf (Uint32Array 512x256, every pixel written): the two 0x36250 passes into the S-buffer (sbuffer.js), 0x3d520 with the
  // gap colour 0x071020 (the render's ebx), 0x3e6f0 with the volume palette and G = f(0.01 * (4.0 * 65536)) (scene +0x30, context +0x424),
  // then the 2D layer: scroll sprite (0x31030) and the flash effect (0x2fdb0), and the 1-pixel border.
  render(k,surf){
    const rows=[[],[],[]].map(()=>Array.from({length:256},()=>[])), [p0,p1]=this.items(k);
    for(const it of p0) insertPolygon(rows[0],it.vs,it.back,this.matOf[it.mi]);
    for(const it of p1) insertVolumePolygon(rows[0],rows[1],rows[2],it.vs,it.back,this.matOf[it.mi]);
    drawSpans(surf,512,256,rows[0],this.tex,0x071020);
    lightVolumes(surf,512,256,rows[1],rows[2],VOLPAL,f(f(0.01)*(4*65536)));
    this.sprites(k,surf); this.effect(k,surf); this.cirkels(k,surf); this.latesprites(k,surf);
    const W=512,H=256; for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // border cleared by the main loop (as parts 8, 9)
  }
  items(k){ const Ms=this.matrices(k), out=[[],[]];
    this.meshes.forEach((m,mi)=>{ const pass=m.name==='Loft05'?1:0, two=TWO.test(m.name), C=xform(m.local,Ms[mi]), uv=m.uv, q=out[pass];
      for(let j=0;j<m.f.length/3;j++){
        const r=meshFace(C,m.f,j,uv,true,0,DEPTHK,true); if(!r||r.idx<0||r.idx>=4096||(r.back&&!two)) continue;
        q.push({idx:r.idx,n:q.length,mi,j,vs:r.vs,back:r.back,li:m.li[j]}); } });
    for(const q of out) q.sort((a,b)=>b.idx-a.idx||b.n-a.n);
    return out; }
}
