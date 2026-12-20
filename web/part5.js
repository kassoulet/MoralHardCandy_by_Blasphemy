// Part 5 (frames 2310-2823, 92.4-112.92 s): boxpipe2.3ds, a box pipe (Box05, 2688 vertices, 4200 faces) deformed by three sine waves,
// flat faces lit per frame (halve + add the material colour of the light index), over havn2.png, takeaway.png on top.
// Port of the part's frame function 0x1ebc0 and its music-event handler 0x1f0e0 (x87 at 53 bits, CW 0x127f: doubles, float32 at the original's stores).
import {gradient} from './raster.js';
import {sin as xsin,cos as xcos} from './libm.mjs';
import {mm,xform,faceOf} from './te2rb.js';
import {normals,lightIdx} from './part3.js';
import {flatPoly,halfAddSpan} from './raster.js';
import {sprite} from './te2rbfx.js';
const f=Math.fround, W=512, H=256;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
export let START=92.34, FIRST_FRAME=2310, LAST_FRAME=2823;
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
const sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const ry=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const trans=(x,y,z)=>{const m=mid();m[12]=x;m[13]=y;m[14]=z;return m;};              // 0x3ad80
function normCols(M){const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
const PROJ=(()=>{const m=mid();m[0]=f(1.1);m[5]=f(2.2);return m;})();   // 0x36250 projection scale of this part's 3D context
// Box05 node matrix: the 3DS key rotation as the engine builds it (float noise -5.0065e-8 / 8.4294e-8 / 1.5e-15 read from the original's memory
// through a hook on 0x3aa50 at frame 2310; derivation not traced), then the node position (42, 0, 0)
const WORLD=new Float32Array([-5.0065153800460394e-08,0,1,0,8.429370268459024e-08,1,1.471582103000418e-15,0,-1,8.429370268459024e-08,-1.7763568394002505e-15,0,42,0,0,1]);
const DEPTHK=f(4096/200);   // depth scale of this part (item order identical to the original at frames 2310-2311 only with 4096/200)
const NWORLD=(()=>{   // normCols of the node matrix without its translation (the matrix 0x347e0 normalises holds none)
  const m=normCols(WORLD);m[12]=m[13]=m[14]=0;return m;})();
// 0x43fca: Watcom pow(x, y) (x87 fyl2x/f2xm1/fscale); here x = 0.5, so 2^-y
const pow05=y=>Math.pow(2,-y);
// music events (0x1f0e0): code = order<<8 | row; time = the row's time (double), stored as float32 in +0x24 / +0x34
function applyEvent(s,code,time){
  if(code===0x1500){s.fl30=1;s.f34=f(time);}
  if(code===0x1300){s.f28=1;s.f2c=8;s.f24=f(time);}
  else if(code===0x1304||code===0x1310){s.f28=1;s.f2c=6;s.f24=f(time);}
  else if(code===0x1400||code===0x1500){s.f28=1;s.f2c=2;s.f24=f(time);}
  else if(code===0x1510||code===0x1520){s.f28=f(0.7);s.f2c=2;s.f24=f(time);}
  else if(code===0x1514){s.f28=f(0.87);s.f2c=2;s.f24=f(time);}
}
// material colour table, built by the init 0x1e800 with 0x43880 gradients (raster.js gradient): black, black -> (12, 60, 155) over 128..227,
// -> (60, 120, 200) over 228..255; equal to the table read from memory before (256/256 entries, Session 28)
const MAT=(()=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[0,0,0],0,256); gradient(p,[0,0,0],[12,60,155],128,100); gradient(p,[12,60,155],[60,120,200],228,28); return p; })();
export class Part5{
  constructor(d,fx,sched){
    this.src=new Float32Array(b64(d.v)); this.F=new Uint16Array(b64(d.f)); this.mat=MAT; this.ev=d.ev; if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; this.ev=sched.rows; }   // another music schedule (schedule.js, Session 30)
      // (part5.json still carries the dumped table, unused: equal to MAT)
    let o=0; const cut=n=>fx.subarray(o,o+=n);
    this.bg=new Uint32Array(cut(W*H*4).slice().buffer);
    const r=cut(107*16*4),sd=new Uint32Array(107*16); for(let i=0;i<sd.length;i++) sd[i]=((255-r[4*i+3])<<24|r[4*i]<<16|r[4*i+1]<<8|r[4*i+2])>>>0;
    this.logo={w:107,h:16,d:sd};
  }
  state(k){   // events with row time <= t applied before the call at t = k*0.04 (no other state carried between frames)
    const t=k*0.04,s={f24:f(START),f28:0,f2c:0,fl30:0,f34:0};
    for(const [c,et] of this.ev) if(et<=t) applyEvent(s,c,et);
    return s;
  }
  frame(k){
    const t=k*0.04,s=this.state(k),dT=t-START,tt=f(dT);
    const A=(dT*34)%14, q=(t-s.f24)*s.f2c;
    const zoff=f(-A), amp=f(xsin(dT)*0.2+(0.5+(pow05(q)*s.f28)*0.3)), inv=f(1-amp);
    const n=this.src.length/3,V=new Float32Array(n*3),src=this.src;
    for(let i=0;i<n;i++){   // 0x1ed38 loop
      const x=src[3*i],y=src[3*i+1],z=src[3*i+2],zz=z+zoff;
      const p1=xsin((y*0.02343+x*0.04012)+tt*2.01232)*(inv*0.5);
      const s2=xsin((zz*0.03433+y*0.03012)+tt*1.2123);
      const p3=xsin((zz*0.13012+y*0.12343)+tt*1.8)*(amp*0.5);
      const s4=xsin((zz*0.12343+x*0.12012)-tt*0.9);
      const r=(p1*s2+0.5)+p3*s4;
      const m=(amp*0.5+0.8)*r; V[3*i]=x*m; V[3*i+1]=y*m; V[3*i+2]=zz;
    }
    let F308=97; if(s.fl30) F308=f(97-(t-s.f34)*8);
    const cam=mm(rx(dT*-0.182),trans(-140,0,F308));
    const N=normCols(mm(mm(cam,rx(f(0.4))),ry(f(0.21)))), L=[N[2],N[6],N[10]];
    return {t,V,cam,L};
  }
  faces(k){
    const fr=this.frame(k),F=this.F,q=[];
    // light 0x347e0: face normals (0x34150) turned by normCols of the object's node rotation (NWORLD), dotted with L
    const I=lightIdx(xform(normals(fr.V,F),NWORLD),fr.L), C=xform(fr.V,mm(WORLD,mm(fr.cam,PROJ)));
    for(let i=0;i<F.length/3;i++){
      const P=[0,1,2].map(j=>{const a=F[3*i+j];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:null,fl:0};});
      const r=faceOf(P,false,0,DEPTHK); if(r&&r.idx>=0&&r.idx<4096)q.push({idx:r.idx,n:i,vs:r.vs,li:I[i]});
    }
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);
    return q;
  }
  render(k,surf){
    surf.set(this.bg);   // 0x43590
    const S={buf:surf,w:W,h:H,pitch:W};
    for(const e of this.faces(k)) flatPoly(S,e.vs.map(v=>({x:v.sx,y:v.sy})),halfAddSpan(this.mat[e.li]));
    sprite(surf,this.logo,256-(this.logo.w>>1),128-(this.logo.h>>1),1,0,W,null);   // 0x31030, opacity 1
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // 1-px border cleared after the render
    return surf;
  }
}
