// Part 6 (frames 2825-3104, 113.0-124.16 s): 1024 flares on a 3D knot, joined by a curve, over handfun2.png, with a 9x8 grid of ring23 tiles
// toggled at random on music events. Port of the part's frame function 0x22030, the curve 0x2d1a0 / 0x2ce00 / 0x822e8 and the event handler 0x224a0
// (x87 at 53 bits, CW 0x127f). Read from the original's memory (re/p6_export.py): the curve's weight/colour tables and hermite basis tables
// (built at start-up). The tile grid and the rand seed follow from the program's start time (SRAND below).
import {FT} from './grid.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
import {mm} from './te2rb.js';
import {stretchBlit,addSat,addTexels} from './raster.js';
import {sprite} from './te2rbfx.js';
const W=512,H=256;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
const f=Math.fround;
export let START=112.94, FIRST_FRAME=2825, LAST_FRAME=3104;
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
const sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const ry=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const trans=(x,y,z)=>{const m=mid();m[12]=x;m[13]=y;m[14]=z;return m;};              // 0x3ad80
// saturated add of a colour (bytes 0..2), as 0x822e8 does it: s = (p & 0xfefeff) + c, carries turned into 0xff
const satAdd=(p,c)=>{const s=((p&0xfefeff)+c)>>>0,m=s&0x1010100;return (s|((m-(m>>>7))>>>0))>>>0;};
const MAGIC=6755399441055744;   // 1.5*2^52 (float32 at 0x81068): x + MAGIC, stored as a double, low 32 bits = x rounded to an integer
const fix=x=>{const v=x+MAGIC; return (v-MAGIC)|0;};
// The main program (0x1da99) seeds the C library rand with time(NULL) ^ 0x7a69, so the tile pattern here and the snowflakes of part 13 are different at every run of the
// original. The frames of the reference run have the clock of the emulator: 1997-04-04 15:00:00 = 860166000 s. No rand call happens before this part.
export const SRAND=(860166000^0x7a69)>>>0;
// rand 0x432d8 (Watcom): seed = seed*0x41c64e6d + 0x3039, result = bits 16..30
export const nextSeed=s=>(Math.imul(s,0x41c64e6d)+0x3039)>>>0;
// start call (0x21ffe..0x2201f): column by column, tile on when rand() > 0x3fff; returns the grid (8 rows of 9) and the seed after it
export function startGrid(){ let s=SRAND; const g=Array(72).fill(0); for(let c=0;c<9;c++) for(let r=0;r<8;r++){ s=nextSeed(s); g[r*9+c]=(s>>>16&0x7fff)>0x3fff?1:0; } return [g,s]; }
export class Part6{
  constructor(d,fx,sched){
    this.lo=b64(d.lo); this.basis=d.basis; this.rows=d.rows; [this.grid0,this.seed]=startGrid();
    if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; this.rows=sched.rows.map(r=>r[2]); }   // the handler acts on every row of the part
    let o=0; const cut=n=>fx.subarray(o,o+=n);
    this.bg=new Uint32Array(cut(W*H*4).slice().buffer);
    this.flare={w:41,h:43,pitch:41,d:new Uint32Array(cut(41*43*4).slice().buffer)};
    const r=cut(23*23*4),sd=new Uint32Array(23*23); for(let i=0;i<sd.length;i++) sd[i]=((255-r[4*i+3])<<24|r[4*i]<<16|r[4*i+1]<<8|r[4*i+2])>>>0;
    this.tile={w:23,h:23,d:sd};
  }
  // 0x224a0 on every music row of the part: row = rand()%8, column = rand()%9, toggle that tile (Watcom rand: seed*0x41c64e6d+0x3039, bits 16..30)
  grid(t){
    let s=this.seed; const g=this.grid0.slice(), rnd=()=>{s=(Math.imul(s,0x41c64e6d)+0x3039)>>>0;return (s>>>16)&0x7fff;};
    for(const et of this.rows){ if(et>t) break; const r=rnd()%8, c=rnd()%9; g[r*9+c]=g[r*9+c]?0:1; }
    return g;
  }
  // 0x2ce00 + 0x822e8: one hermite segment (P0,T0)->(P1,T1) drawn as anti-aliased 2x2 dots, intensity i0 -> i1
  segment(surf,P0,T0,P1,T1,i0,i1,st){
    const h=x=>f(x*0.5), lo=this.lo;
    const C=[f(f(f(h(P0[0])+h(T0[0]))+h(P1[0]))-h(T1[0])), f(f(f(h(P0[1])+h(T0[1]))+h(P1[1]))-h(T1[1]))];
    const len=Math.trunc((Math.sqrt((C[1]-P0[1])**2+(C[0]-P0[0])**2)+Math.sqrt((C[1]-P1[1])**2+(C[0]-P1[0])**2))*0.125);
    let e=null; for(let j=0;j<7;j++) if(len<=this.basis[j].n){e=this.basis[j];break;}
    if(e){ st.i30=((i0+e.off)<<16)|0; } else { e=this.basis[7]; st.i30=(st.i30+((e.off+i0)<<16))|0; }   // fallback keeps the previous segment's counter
    const di=Math.imul(i1-i0,e.step), B=e.b, X=[P0[0],T0[0],P1[0],T1[0]], Y=[P0[1],T0[1],P1[1],T1[1]];
    const pt=j=>{const b=4*j; return [fix(B[b]*X[0]+(B[b+1]*X[1]+(B[b+2]*X[2]+B[b+3]*X[3]))), fix(B[b]*Y[0]+(B[b+1]*Y[1]+(B[b+2]*Y[2]+B[b+3]*Y[3])))];};
    let [x0,y0]=pt(0);
    for(let j=1;j<=e.n;j++){
      const [x1,y1]=pt(j), ip=st.i30>>>16, dx=(x1-x0)>>3, dy=(y1-y0)>>3;
      let x=x0+(dx>>1), y=y0+(dy>>1);
      for(let k=0;k<8;k++,x=(x+dx)|0,y=(y+dy)|0){
        if((x>>>0)>=130816||(y>>>0)>=65280) continue;
        const fx=x&255, fy=y&255, i=(y>>8)*W+(x>>8);
        const a=lo[0x74+fx]+ip, c=lo[0x74+(255-fx)]+ip, by=lo[0x74+fy], ny=lo[0x74+(255-fy)];
        const col=q=>lo[0x274+4*q]|lo[0x275+4*q]<<8|lo[0x276+4*q]<<16|lo[0x277+4*q]<<24;
        surf[i]=satAdd(surf[i],col(lo[0x174+ny+c])); surf[i+1]=satAdd(surf[i+1],col(lo[0x174+ny+a]));
        surf[i+W]=satAdd(surf[i+W],col(lo[0x174+by+c])); surf[i+W+1]=satAdd(surf[i+W+1],col(lo[0x174+by+a]));
      }
      x0=x1; y0=y1; st.i30=(st.i30+di)|0;
    }
  }
  // 0x2d1a0: closed curve through the n points (x, y, intensity, - per 4 entries), tangents 0.5*(P[i+1]-P[i-1]) (float32 difference, then halved)
  // (also used by part 13 with its own tables: Part6.prototype.curve.call({lo, basis, segment}, surf, pts, n))
  curve(surf,pts,n=1024){
    const P=i=>[pts[4*i],pts[4*i+1]], I=i=>pts[4*i+2], T=(a,b)=>[f(f(pts[4*a]-pts[4*b])*0.5),f(f(pts[4*a+1]-pts[4*b+1])*0.5)], st={i30:0};
    let T0=T(1,n-1);
    for(let i=0;i<n-2;i++){ const T1=T(i+2,i); this.segment(surf,P(i),T0,P(i+1),T1,I(i),I(i+1),st); T0=T1; }
    const Tl=T(0,n-2); this.segment(surf,P(n-2),T0,P(n-1),Tl,I(n-2),I(n-1),st);
    this.segment(surf,P(n-1),Tl,P(0),T(1,n-1),I(n-1),I(0),st);
  }
  render(k,surf){
    const t=k*FT, pts=this.points(k), lo=this.lo;
    surf.set(this.bg);   // 0x43590
    const S={w:W,h:H,pitch:W}, F=this.flare;
    for(let i=0;i<1024;i++){   // 0x2fdb0 = 0x2f8e0 with row fn 0x827b2: nearest texel, saturated add
      stretchBlit(S,F,pts[4*i],pts[4*i+1],pts[4*i+3],pts[4*i+3],(start,u0,v0,du,dv,w,h)=>addTexels(surf,W,F,start,u0,v0,du,dv,w,h));
      pts[4*i+2]=lo[0x74+pts[4*i+2]];   // intensity byte from the weight table 0x81074 (stored in the point array)
    }
    this.curve(surf,pts);
    const g=this.grid(t);
    for(let c=0;c<9;c++) for(let r=0;r<8;r++) if(g[r*9+c]) sprite(surf,this.tile,280+30*r+15*(c&1),10+27*c,1,0,W,null);   // 0x31030
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // 1-px border cleared after the render
    return surf;
  }
  // flare i: knot point (cos b*60 + cos g*10, sin b*60 + sin g*10, cos c*60) with c, b, g = a*20pi, a*2pi, a*256pi + phases, a = i/1024;
  // turned by the frame matrix (0x315f0), projected at 178/z around (156, 138); intensity index min(255, trunc(71475712/z^3)); size 20/z
  points(k){
    const t=k*FT,dT=t-START;
    const M=mm(mm(rx(f(xsin(dT*-0.192)*0.2)),ry(f(xsin(dT*-0.132)*0.5))),trans(0,0,f(dT*2+117)));   // order checked: the other 3 orders give 1024 points off
    const p0=dT*0.293242,p1=dT*0.32323,p2=dT*0.12323,out=new Float32Array(1024*4);
    for(let i=0;i<1024;i++){
      const a=i*0.0009765625, c1=xcos(a*62.83185307179586+p0), b=a*6.283185307179586+p1, g=a*804.247719318987+p2;
      const x=f(xcos(b)*60+xcos(g)*10), y=f(xsin(b)*60+xsin(g)*10), z=f(c1*60);
      const X=f(((x*M[0]+f(y*M[4]))+z*M[8])+M[12]), Y=f(((x*M[1]+f(y*M[5]))+z*M[9])+M[13]), Z=f(((x*M[2]+f(y*M[6]))+z*M[10])+M[14]);   // 0x315f0
      const iz=1/Z, inten=71475712/((Z*Z)*Z);
      out[4*i]=f((X*178)*iz+156); out[4*i+1]=f(138-(Y*178)*iz); out[4*i+2]=Math.min(255,Math.trunc(inten)); out[4*i+3]=f(20/Z);   // [2]: index into the weight table
    }
    return out;
  }
}
