// Part 13 (part object 12, vtable 0x106bb4: init 0x1ffd0, start 0x20060, render 0x20280; frames 5305-5624, t >= 212.14 s): orange.png, flarec,
// snefnug1-4: a sphere of flares (20 rings) waving, drawn at half resolution with a zoom feedback and upscaled, ring curves, snowflakes, a flash.
// In the player since Session 28: 320/320 frames exact vs the recompile (tools/portvsrc.mjs RC part13 5305 5624). Images and tables are read from
// the original's memory (re/p13_export.py); the event handler 0x20ed0 is transcribed (handlerState) and replayed on the music rows.
import {mm,xf315} from './te2rb.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
import {stretchBlit,addSat} from './raster.js';
import {Part6,startGrid,nextSeed} from './part6.js';
import {blit} from './part7.js';
const f=Math.fround;
// loop-free schedule by default (re/golden/rows.json); new Part13(d,fx,sched) with sched = schedule.js partSchedule(...) runs it on another one (Session 30)
export let START=212.14, FIRST_FRAME=5305, LAST_FRAME=5624;
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
const ry=a=>{const s=f(xsin(f(a))),c=f(xcos(f(a))),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const trans=(x,y,z)=>{const m=mid();m[12]=f(x);m[13]=f(y);m[14]=f(z);return m;};                     // 0x3ad00 / 0x3ad80
// event handler 0x20ed0 (read), on the music rows of the part (re/golden/rows.json via re/p13_export.py: [position, time], applied when time <= t,
// before the render; the start call 0x20060 sets f28 = 1, f2c = f38 = f(start), the rest 0, +0x10 = start, +0x18 = 0):
//   row byte 0x20: f30 = 0.9, f34 = 4, f2c = f(time); 0x2a10, 0x2b10: f30 = -0.6, f34 = 4, f2c = f(time);
//   0x2900, 0x2a00: kick (f40, f44, f48) = (0, -40, 0), f3c = 4, f38 = f(time); 0x2b00: kick (0, 40, 0), f3c = 4, f38 = f(time);
//   0x2b00: flash +0x10 = time - 6, +0x18 = 0.012; 0x2b2f: +0x10 = time - 0.1, +0x18 = 1.5
let P13_START=212.14000000000001;
// the part's music rows the handler acts on ([order<<8|row, time] from re/golden/rows.json, i.e. the XM's timing; the other rows change nothing)
let ROWS13=[[0x2920,213.74],[0x2a00,215.34],[0x2a10,216.94],[0x2a20,218.54],[0x2b00,220.14],[0x2b10,221.74],[0x2b20,223.34],[0x2b2f,224.84]];
function handlerState(rows,t){
  const v={f28:1,f2c:f(P13_START),f30:0,f34:0,f38:f(P13_START),f3c:0,kick:[0,0,0],T10:P13_START,R18:0};
  for(const [pos,time] of rows){ if(time>t) break;
    if(pos===0x2b00){ v.R18=0.012; v.T10=time+-6; }
    if(pos===0x2b2f){ v.R18=1.5; v.T10=time+-0.1; }
    if((pos&0xff)===0x20){ v.f30=f(0.9); v.f34=4; v.f2c=f(time); }
    if(pos===0x2900||pos===0x2a00){ v.f3c=4; v.kick=[0,-40,0]; v.f38=f(time); }
    if(pos===0x2b00){ v.f3c=4; v.kick=[0,40,0]; v.f38=f(time); }
    if(pos===0x2a10||pos===0x2b10){ v.f30=f(-0.6); v.f34=4; v.f2c=f(time); } }
  return v; }
// snowflakes: 70 records (time, x, y0, speed, sprite) seeded by the start call 0x20060 with the C library rand (Watcom LCG, as part 6) from the
// seed it finds then (part 6's 72 + 2*112 calls after the clock-dependent srand; no other call in between: 3383441457 as read from memory) and the part's start time (the object's double 212.14000000000001, the music
// row time; the literal 212.14 gives off-by-one y on later frames): sprite = snefnug[rand%4] (heights 48, 78, 64, 100), x = rand%200 + rand%100 - 100,
// y0 = rand%(h + 256) - h, speed = f(rand%140 + 20). Each frame (0x209c2): y = trunc((t - time)*speed + y0); y > 256 -> respawn at time t
// (sprite, x as above, y0 = -h - rand%24, speed) and not drawn, else drawn at (x, y) with 0x31030 (opacity 1)
const SEED=(()=>{ let s=startGrid()[1]; for(let i=0;i<2*112;i++) s=nextSeed(s); return s; })(), SNOW_H=[48,78,64,100];
export function snowflakes(k){
  let s=SEED>>>0; const rnd=()=>{s=(Math.imul(s,0x41c64e6d)+0x3039)>>>0;return (s>>>16)&0x7fff;}, fl=[];
  for(let i=0;i<70;i++){ const sp=rnd()%4, a=rnd()%200, b=rnd()%100, h=SNOW_H[sp], y0=rnd()%(h+256)-h; fl.push({T:P13_START,sp,x:b+a-100,y0,v:f(rnd()%140+20)}); }
  let out=[];
  for(let kk=FIRST_FRAME;kk<=k;kk++){ const t=kk*0.04; out=[];
    for(const q of fl){ const y=Math.trunc((t-q.T)*q.v+q.y0);
      if(y>256){ q.T=t; q.sp=rnd()%4; const a=rnd()%200, b=rnd()%100; q.x=b+a-100; q.y0=-SNOW_H[q.sp]-rnd()%24; q.v=f(rnd()%140+20); }
      else out.push([q.sp,q.x,y]); } }
  return out;
}
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
const C_INT=336000000;   // float at 0x1016dd: flare intensity = C / z^3
export class Part13{
  // d, fx: re/p13_export.py (tables and images read from the original's memory at frame 5305)
  constructor(d,fx,sched){ if(sched){ START=P13_START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; ROWS13=sched.rows; } this.rows=ROWS13; if(!d) return;
    const lo=b64(d.lo); this.curveCtx={lo,basis:d.basis,segment:Part6.prototype.segment}; this.W8=lo.slice(0x6a0,0x7a0);
    let o=0; const cut=n=>fx.slice(o,o+=n), u32=n=>new Uint32Array(cut(4*n).buffer);
    const [fw,fh]=d.flare, [ow,oh]=d.orange; this.flare={w:fw,h:fh,pitch:fw,d:u32(fw*fh)}; this.pal=u32(256);
    const sp=d.snow.map(([w,h])=>({w,h,d:u32(w*h)})); this.ix=cut(ow*oh); for(const q of sp) q.m=cut(q.w*q.h); this.snow=sp;
    this.view=new Uint32Array(256*128); }
  state(k){ const v=handlerState(this.rows,k*0.04); return [v.f28,v.f2c,v.f30,v.f34,v.f38,v.f3c,...v.kick]; }
  // render 0x20294..0x2044c: S = f(0.5^((t - f2c)*f34) * f30 + f28) (global 0x1077c4), kick = 0.5^((t - f38)*f3c) * (f40, f44, f48);
  // M = ry(dT*-0.821) * ry(f(sin(dT*-0.132))) * T(kick) * T(0, 0, dT*3 + 182) (order fitted: rotations about one axis and translations commute
  // up to float rounding; 7 of the 24 orders give the original's floats on every point)
  frame(k){ const t=k*0.04, dT=t-START, [f28,f2c,f30,f34,f38,f3c,f40,f44,f48]=this.state(k);
    const S=f(Math.pow(0.5,(t-f2c)*f34)*f30+f28), r=Math.pow(0.5,(t-f38)*f3c);
    const M=mm(mm(mm(ry(dT*-0.821),ry(xsin(dT*-0.132))),trans(r*f40,r*f44,r*f48)),trans(0,0,dT*3+182));
    return {dT,S,f28,M}; }
  // flare items (loop 0x204b1..0x2089f): ring i = 0..19 at angle (i + 0.5)*pi*0.05, radius R = f(100 sin), height Y = f(100 cos), n points
  // (n = 20 when 100 sin*2pi*0.25 >= 20, else trunc(max(4, R*2pi*0.25))); point j at angle (i*0.5 + j)*2pi/n, displaced by three sine waves
  // (constants 61/0.0131/0.0109, 60/0.0031/0.0081/0.0141/0.0021, 63/0.0101/0.0121 and time phases dT*0.5231 .. dT*0.4312), normalised, scaled by
  // f((S - f28)*30 + 100), through M (0x315f0), projected x = X*79/Z + f(179.2), y = 64 - Y*79/Z on the 256x128 view, size f(S*7200/Z^2)
  flares(k){ const {dT,S,f28,M}=this.frame(k), P=[.5231,.6312,.5631,.5012,.4231,.4312].map(c=>dT*c), sc=f((S-f28)*30+100), o=new Float64Array(3), out=[];
    for(let i=0;i<20;i++){ const ang=(i+0.5)*Math.PI*0.05, R=f(xsin(ang)*100), Y=f(xcos(ang)*100), raw=(xsin(ang)*100)*(2*Math.PI)*0.25;
      let n; if(raw>4&&raw>=20) n=20; else { const r2=R*(2*Math.PI)*0.25; n=r2>4?r2:4; } n=Math.trunc(n);
      for(let j=0;j<n;j++){ const a=(i*0.5+j)*((2*Math.PI)/n), Z0=f(R*xsin(a)), X0=R*xcos(a);
        const X1=61*xcos(Y*0.0131+P[0])*xsin(Z0*0.0109+P[1])+X0, Xs=f(X1);
        const cosC=xcos(X1*0.0101+P[4]), Y1=Y+60*xsin((Y*0.0031+X1*0.0081)+P[2])*xcos((Z0*0.0141+X1*0.0021)+P[3]), Ys=f(Y1);
        const Z1=Z0+63*cosC*xsin(Y1*0.0121+P[5]), Zs=f(Z1);
        const L=f(Math.sqrt((Xs*Xs+Ys*Ys)+Z1*Zs)); let x=Xs,y=Ys,z=Zs; if(L>0){ const iv=1/L; x=f(Xs*iv); y=f(Ys*iv); z=f(Zs*iv); }
        xf315(f(sc*x),f(sc*y),f(sc*z),M,o,0); const X=f(o[0]),Yv=f(o[1]),Z=f(o[2]), iz=1/Z;
        out.push({ring:i,x:f(X*79*iz+f(179.2)),y:f(64-Yv*79*iz),s:f((S*7200)/(Z*Z)),z:Z}); } }
    return out; }
  // 0x1f930: zoom feedback on the 256x128 view, in place. Offsets U(c) = trunc((11 - c)*S*120), V(r) = trunc((4 - r)*S*120) (8.8 fixed point)
  // on a 17x9 grid; 16x16 blocks walked away from the centre block (11, 4) in four quadrants, each block from its corner nearest the centre
  // (0x1f370 / 0x1f4d0 / 0x1f640 / 0x1f7b0), offsets interpolated with truncated /16 steps; per pixel the span 0x8256c samples the view
  // bilinearly at the pixel + (u, v)/256 (weights W[((v>>5)&7)*32 + ((u>>5)&7)*4 ..+3], B|R and G channels as one exact integer sum,
  // rounded /256 by the 1.5*2^60 double trick, the G byte taken from bit 32) and writes new - new/8 + old/8 per channel
  warp(view,S,W8){
    const VW=256, U=[], V=[], d16=x=>(x<0?-Math.floor(-x/16):Math.floor(x/16));
    for(let r=0;r<9;r++){ U.push([]); V.push([]); for(let c=0;c<17;c++){ U[r].push(Math.trunc(((11-c)*S)*120)); V[r].push(Math.trunc(((4-r)*S)*120)); } }
    const span=(i0,step,u,v,du,dv)=>{ let i=i0;
      for(let n=0;n<16;n++,i+=step,u=(u+du)|0,v=(v+dv)|0){
        const wi=((v>>5)&7)*32+((u>>5)&7)*4, src=i+(u>>8)+(v>>8)*VW, p=[view[src],view[src+1],view[src+VW],view[src+VW+1]];
        let acc=0; for(let q=0;q<4;q++) acc+=W8[wi+q]*((p[q]&0xff00ff)+((p[q]>>>8)&255)*4294967296);
        let r=acc/256, fl=Math.floor(r); if(r-fl>0.5||(r-fl===0.5&&fl%2!==0)) fl++;
        const lo=fl%4294967296, hi=Math.floor(fl/4294967296)&255, e=((lo&0xffff00ff)|(hi<<8))>>>0, d=view[i];
        view[i]=((e-((e>>>3)&0x1f1f1f))+((d>>>3)&0x1f1f1f))>>>0; } };
    // block (c, r) from start corner S0 with x-neighbour X, y-neighbour Y, opposite O; pixel step sx (+-1), row step sy (+-1)
    const block=(c,r,S0,X,Y,O,x0,y0,sx,sy)=>{
      let du=d16(X[0]-S0[0]), dv=d16(X[1]-S0[1]); const eu=d16(Y[0]-S0[0]), ev=d16(Y[1]-S0[1]), ddu=d16(d16(O[0]-Y[0])-du), ddv=d16(d16(O[1]-Y[1])-dv);
      let u=S0[0], v=S0[1];
      for(let j=0;j<16;j++){ span((r*16+y0+sy*j)*VW+c*16+x0,sx,u,v,du,dv); u+=eu; v+=ev; du+=ddu; dv+=ddv; } };
    const P=(r,c)=>[U[r][c],V[r][c]];
    for(let r=4;r<8;r++) for(let c=11;c<16;c++) block(c,r,P(r,c),P(r,c+1),P(r+1,c),P(r+1,c+1),0,0,1,1);      // 0x1f370
    for(let r=4;r<8;r++) for(let c=10;c>=0;c--) block(c,r,P(r,c+1),P(r,c),P(r+1,c+1),P(r+1,c),15,0,-1,1);   // 0x1f4d0
    for(let r=3;r>=0;r--) for(let c=11;c<16;c++) block(c,r,P(r+1,c),P(r+1,c+1),P(r,c),P(r,c+1),0,15,1,-1);  // 0x1f640
    for(let r=3;r>=0;r--) for(let c=10;c>=0;c--) block(c,r,P(r+1,c+1),P(r+1,c),P(r,c+1),P(r,c),15,15,-1,-1); // 0x1f7b0
  }
  // the flares into the cleared 256x128 view (0x2fdb0 with flarec: nearest-texel stretch, saturated add, as part 11's flares)
  drawFlares(k,view,F){ this.drawFlaresItems(this.flares(k),view,F); }
  drawFlaresItems(items,view,F){ const VW=256,VH=128;
    for(const p of items) stretchBlit({w:VW,h:VH,pitch:VW},F,p.x,p.y,p.s,p.s,(start,u0,v0,du,dv,w,h)=>{ let v=v0>>>0;
      for(let y=0;y<h;y++,v=(v+dv)>>>0){ const sr=(v>>>16)*F.pitch; let u=u0>>>0,d=start+y*VW; for(let x=0;x<w;x++,d++,u=(u+du)>>>0) view[d]=addSat(view[d],F.d[sr+(u>>>16)]); } }); }
  // per-ring point lists of the flare loop (0x207cb..0x20845: x, y of each flare and the byte lo[0x74 + min(255, trunc(C/f(z^3)))]),
  // doubled (0x208fc: f(x*2), f(y*2)) for the curve 0x2d1a0 (part 6's closed cardinal curve), one call per ring
  rings(items){ const lo=this.curveCtx.lo, R=[];
    for(const p of items){ const Z3=f((p.z*p.z)*p.z); let i=Math.trunc(C_INT/Z3); if(i>=255) i=255;
      (R[p.ring]??=[]).push(f(p.x*2),f(p.y*2),lo[0x74+i],0); }
    return R; }
  // end flash (0x20aaf..0x20e5a) while the rate +0x18 > 0: F = clamp((t - start)*rate, 0, 1), g = f(F*2); for i = 0..511
  // v = trunc(((((g - 0.5) + 0.1 sin(i*0.075 + dT*8.521)) + 0.1 cos(i*0.213 - dT*9.331)) + 0.1 cos(i*2.178 - dT*24.5421) + 0.1 sin(i*2.805 + dT*28.5621)
  // + 0.1 sin(i*4.23 - dT*10.4721))*255) clamped to 0..255, entry = (v, trunc(v*0.9), trunc(v*0.6)) as R, G, B; a 512x256 view of that one row
  // (pitch 0) is blitted (0x30cb0) onto a view of the even screen rows (half height, double pitch) and then onto the whole screen: row fn [0x1078dc] = 0x8306f, saturated add
  flash(k,surf){ const t=k*0.04, h=handlerState(this.rows,t), T0=h.T10, rate=h.R18; if(!(rate>0)) return;
    let F=(t-T0)*rate; F=0>=F?0:(1<=F?1:F); const dT=t-P13_START, g=f(F*2)+-0.5;
    const A=dT*8.521, B=dT*9.331, C=dT*24.5421, D=dT*28.5621, E=dT*10.4721, row=new Uint32Array(512);
    for(let i=0;i<512;i++){ const s1=xsin(i*0.075+A)*0.1, c2=xcos(i*0.213-B)*0.1, c3=xcos(i*2.178-C)*0.1, s4=xsin(i*2.805+D)*0.1, s5=xsin(i*4.23-E)*0.1;
      let v=Math.trunc(((((g+s1)+c2)+c3)+s4+s5)*255); v=v<=0?0:(v>=255?255:v);
      row[i]=(v<<16|Math.trunc(v*0.9)<<8|Math.trunc(v*0.6))>>>0; }
    for(let y=0;y<256;y++){ const o=y*512, n=(y&1)?1:2; for(let x=0;x<512;x++){ let d=surf[o+x]; for(let r=0;r<n;r++) d=addSat(d,row[x]); surf[o+x]=d; } } }
  // one frame k: the flares into the cleared 256x128 view, zoom feedback, 2x upscale to the screen, orange.png added, the 20 ring curves,
  // the snowflakes (0x31030, opacity 1), the flash, a 1-pixel black border
  render(k,surf){ const v=this.view; v.fill(0); const items=this.flares(k);
    this.drawFlaresItems(items,v,this.flare); this.warp(v,this.frame(k).S,this.W8); this.upscale(v,256,128,surf,512); this.orange(surf,this.ix,this.pal);
    const R=this.rings(items); for(const pts of R) Part6.prototype.curve.call(this.curveCtx,surf,pts,pts.length/4);
    for(const [sp,x,y] of snowflakes(k)) blit(surf,this.snow[sp],x,y);
    this.flash(k,surf);
    for(let x=0;x<512;x++)surf[x]=surf[255*512+x]=0; for(let y=0;y<256;y++)surf[y*512]=surf[y*512+511]=0;   // 1-pixel black border (as part 12)
    return surf; }
  // 0x30e30 at (0, 0) (row fn 0x83155, as part 8): orange.png as an 8-bit image + palette, dst = paddusb(dst, pal[index]) on all 4 bytes
  orange(surf,ix,pal){ for(let i=0;i<surf.length;i++){ const p=pal[ix[i]], d=surf[i]; let r=0; for(let q=0;q<32;q+=8) r|=Math.min(255,(d>>>q&255)+(p>>>q&255))<<q; surf[i]=r>>>0; } }
  // 0x1fe40: 2x upscale of the 256x128 view into the 512x256 screen: each source row expanded (pixel, then the average
  // ((a & 0xfefefe) + (b & 0xfefefe)) >> 1 with its right neighbour; the last two pixels = the last source pixel), the rows in between =
  // ((above >> 1) & 0x7f7f7f7f) + ((below >> 1) & 0x7f7f7f7f), the last row a copy of the one above it
  upscale(src,sw,sh,dst,dw){
    const row=(y,o)=>{ const r=y*sw; for(let x=0;x<sw-1;x++){ const a=src[r+x],b=src[r+x+1]; dst[o+2*x]=a; dst[o+2*x+1]=((a&0xfefefe)+(b&0xfefefe))>>>1; }
      dst[o+dw-1]=src[r+sw-1]; dst[o+dw-2]=dst[o+dw-1]; };
    row(0,0);
    for(let y=0;y<sh-1;y++){ const o=(2*y+1)*dw; row(y+1,o+dw);
      for(let x=0;x<dw;x++) dst[o+x]=(((dst[o-dw+x]>>>1)&0x7f7f7f7f)+((dst[o+dw+x]>>>1)&0x7f7f7f7f))>>>0; }
    const o=(2*sh-1)*dw; for(let x=0;x<dw;x++) dst[o+x]=dst[o-dw+x]; }
}
