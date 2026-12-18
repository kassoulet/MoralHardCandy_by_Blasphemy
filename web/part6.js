// Part 6 (frames 2825-3104, 113.0-124.16 s): 1024 flares on a 3D knot, joined by a curve, over handfun2.png, with a 9x8 grid of ring23 tiles
// toggled at random on music events. Port of the part's frame function 0x22030 (x87 at 53 bits, CW 0x127f). IN PROGRESS: only the flare positions.
import {sin as xsin,cos as xcos} from './libm.mjs';
import {mm} from './te2rb.js';
const f=Math.fround;
export const START=112.94, FIRST_FRAME=2825, LAST_FRAME=3104;
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
const sc=a=>[f(xsin(a)),f(xcos(a))];
const rx=a=>{const [s,c]=sc(f(a)),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};   // 0x3ab20
const ry=a=>{const [s,c]=sc(f(a)),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};   // 0x3abc0
const trans=(x,y,z)=>{const m=mid();m[12]=x;m[13]=y;m[14]=z;return m;};              // 0x3ad80
export class Part6{
  // flare i: knot point (cos b*60 + cos g*10, sin b*60 + sin g*10, cos c*60) with c, b, g = a*20pi, a*2pi, a*256pi + phases, a = i/1024;
  // turned by the frame matrix (0x315f0), projected at 178/z around (156, 138); intensity index min(255, trunc(71475712/z^3)); size 20/z
  points(k){
    const t=k*0.04,dT=t-START;
    const M=mm(mm(rx(f(xsin(dT*-0.192)*0.2)),ry(f(xsin(dT*-0.132)*0.5))),trans(0,0,f(dT*2+117)));   // order checked: the other 3 orders give 1024 points off
    const p0=dT*0.293242,p1=dT*0.32323,p2=dT*0.12323,out=new Float32Array(1024*4);
    for(let i=0;i<1024;i++){
      const a=i*0.0009765625, c1=xcos(a*62.83185307179586+p0), b=a*6.283185307179586+p1, g=a*804.247719318987+p2;
      const x=f(xcos(b)*60+xcos(g)*10), y=f(xsin(b)*60+xsin(g)*10), z=f(c1*60);
      const X=f(((x*M[0]+f(y*M[4]))+z*M[8])+M[12]), Y=f(((x*M[1]+f(y*M[5]))+z*M[9])+M[13]), Z=f(((x*M[2]+f(y*M[6]))+z*M[10])+M[14]);   // 0x315f0
      const iz=1/Z, inten=71475712/((Z*Z)*Z);
      out[4*i]=f((X*178)*iz+156); out[4*i+1]=f(138-(Y*178)*iz); out[4*i+2]=Math.min(255,Math.trunc(inten)); out[4*i+3]=f(20/Z);
    }
    return out;
  }
}
