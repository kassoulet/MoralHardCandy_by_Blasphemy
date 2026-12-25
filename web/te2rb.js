// te2rb (part 2) 3D pass in JS: camera, matrices, vertices, clipping and line setup follow the engine's x87 code at the demo's real precision
// (CW 0x127f: 53-bit, round to nearest): expressions in doubles, f() = Math.fround exactly where the original stores a float.
// (The older Python models re/te2rb_*.py round every operation to float32: they were fitted to a harness that ran the x87 at 24 bits.)
// Sphere01 textured polygons (0x40660, raster.js texturedPoly) + Tube03 flat faces (0x3fd50, flatPoly) and wire (AA additive lines, 0x300a0 setup + 0x2ff80).
import {texturedPoly,flatPoly,textureSpan,addSpan} from './raster.js';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
const START=26.5;
const PIH=1.5707963267948966;
import {sin as xsin,cos as xcos,atan2 as xatan2} from './libm.mjs';
// ---- camera (0x36810 and callees). The demo runs the x87 at 53-bit precision (CW 0x127f): intermediate results are doubles, every store to a
// float variable rounds to float32 (f). sin/cos/atan2 are glibc's correctly rounded results (libm.mjs), as the original's fsin/fcos/fpatan under the emulator.
// Hermite 0x379d0 (xyz) / 0x37ef0 (roll), non-looping tracks with zero ease: u = f((fr-f0)/(f1-f0)), basis from A=u*u, B=A*u.
// Component 0 (and the roll) use the basis straight from the registers, components 1 and 2 its float32 copies.
export function hermite(keys,fr,comp){
  const n=keys.length;
  if(fr<keys[0].f) return keys[0].v;
  if(fr>=keys[n-1].f) return keys[n-1].v;
  let i=0; while(i<n-2&&!(keys[i+1].f>=fr))i++;
  const k0=keys[i],k1=keys[i+1];
  const u=f((fr-k0.f)/(k1.f-k0.f)),A=u*u,B=A*u;
  const w1=B*-2+A*3, w0=(2*B-A*3)+1, wo=(B-A*2)+u, wi=B-A;   // weights of k1.v, k0.v, k0 out-tangent, k1 in-tangent
  const out=[f((wo*k0.to[0]+(w1*k1.v[0]+w0*k0.v[0]))+wi*k1.ti[0])];
  const W1=f(w1),W0=f(w0),WO=f(wo),WI=f(wi);
  for(let c=1;c<comp;c++) out.push(f(((W1*k1.v[c]+W0*k0.v[c])+WO*k0.to[c])+WI*k1.ti[c]));
  return out;
}
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
// 0x3aa50: out[i][j] = ((A[i][1]B[1][j] + A[i][0]B[0][j]) + A[i][2]B[2][j]) + A[i][3]B[3][j], one float32 store per element
export function mm(A,B){const o=new Float32Array(16);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)o[i*4+j]=((A[i*4+1]*B[4+j]+A[i*4]*B[j])+A[i*4+2]*B[8+j])+A[i*4+3]*B[12+j];
  return o;}
// 0x3ac60 / 0x3ab20 / 0x3abc0: rotation matrices, s = f(sin a), c = f(cos a)
const sc=a=>[f(xsin(a)),f(xcos(a))];
const rz=a=>{const [s,c]=sc(a),m=mid();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;};
const rx=a=>{const [s,c]=sc(a),m=mid();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};
const ry=a=>{const [s,c]=sc(a),m=mid();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};
const trans=(x,y,z)=>{const m=mid();m[12]=x;m[13]=y;m[14]=z;return m;};
// Watcom asin 0x55142 = atan2(x, sqrt(1-x*x)); acos 0x54ebc = pi/2 - asin(x) (its tbyte pi/2 equals the double pi/2)
const asin=x=>xatan2(x,Math.sqrt(1-x*x)), acos=x=>PIH-asin(x);
export function viewMatrix(pos,tgt,roll){
  const [px,py,pz]=pos,[tx,ty,tz]=tgt;
  const dx=tx-px,dy=ty-py,dz=tz-pz;
  const L=Math.sqrt((dy*dy+dx*dx)+dz*dz),H=Math.sqrt(dz*dz+dx*dx);
  const pitch=f(asin(dy/L));
  let yaw=f(acos(dz/H)); if(tx>px)yaw=-yaw;
  const R=f(((roll*2)*Math.PI)*0.0027777777777777775);
  let m=mm(trans(f(-px),f(-py),f(-pz)),ry(yaw)); m=mm(m,rx(pitch)); return mm(m,rz(R));
}
export const PROJ=(()=>{const m=mid();m[0]=f(2/8);m[5]=f(2/4);return m;})();
// ---- scene
const DEPTHK2=f(f(4096)/f(88000));   // depth scale of part 2
export const setWireLog=l=>{WIRELOG=l;};
export class Te2rb{
  constructor(d,tex){
    this.cam=d.cam; this.texSpan=textureSpan(new Uint32Array(Uint8Array.from(tex).buffer),0xff0000);   // 256x256 BGRX texture, material mask 0xff (<<16)
    const T=d.tube,S=d.sphere;
    this.tube={v:new Float32Array(b64(T.v)),f:new Uint16Array(b64(T.f)),ff:new Uint8Array(b64(T.ff)),li:new Uint8Array(b64(T.li)),t:T.t}; this.ramp3=new Uint32Array(b64(d.ramp));   // li = per-face light index (engine dump), ramp = material colour table
    this.sph={v:new Float32Array(b64(S.v)),uv:new Float32Array(b64(S.uv)),f:new Uint16Array(b64(S.f)),W:new Float32Array(b64(S.W))};
    this.ramp=new Uint32Array(256); for(let i=0;i<256;i++){const c=Math.min(255,Math.trunc(0.25*i));this.ramp[i]=((c<<16|c<<8|c)&0xfefeff)>>>0;}  // 0x2fe70 ramp, g=0.25 (every probed frame)
  }
  view(t){const fr=f((t-START)*35),c=this.cam;
    return viewMatrix(hermite(c.pos,fr,3),hermite(c.tgt,fr,3),hermite(c.roll,fr,1)[0]);}
  // 0x31690 camera-space vertices: cam_j = ((y*M[4+j] + x*M[j]) + z*M[8+j]) + M[12+j], one float32 store per component
  xform(P,M){const n=P.length/3,o=new Float32Array(n*3);
    const [m0,m1,m2,,m4,m5,m6,,m8,m9,m10,,m12,m13,m14]=M;
    for(let i=0;i<3*n;i+=3){const x=P[i],y=P[i+1],z=P[i+2];
      o[i]=((y*m4+x*m0)+z*m8)+m12; o[i+1]=((y*m5+x*m1)+z*m9)+m13; o[i+2]=((y*m6+x*m2)+z*m10)+m14;}
    return o;}
  items(t){
    const V=this.view(t),Vp=mm(V,PROJ),q=[];
    // Sphere01: textured polygons
    {const S=this.sph,C=this.xform(S.v,mm(S.W,Vp));
     for(let k=0;k<S.f.length;k+=3){
       const r=meshFace(C,S.f,k/3,S.uv,true,0,DEPTHK2); if(r)q.push({idx:r.idx,n:q.length,kind:1,vs:r.vs});}}
    // Tube03: wire
    {const T=this.tube,M=mm(worldTube(T.t),Vp),C=this.xform(T.v,M);
     for(let k=0;k<T.f.length/3;k++){
       const r=meshFace(C,T.f,k,null,false,T.ff[k],DEPTHK2); if(r)q.push({idx:r.idx,n:q.length,kind:0,vs:r.vs,fl:r.fl,li:T.li[k]});}}
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);   // buckets 0..4095, head insertion (LIFO within a bucket)
    return q.filter(e=>e.idx>=0&&e.idx<4096);
  }
  // cull, outcode, clip, project: one queued face or null
  face(P,tex,fl=0,sc=DEPTHK2,keepBack=false){
    const p0=P[0].c,p1=P[1].c,p2=P[2].c;
    const e=[0,1,2].map(k=>f(p1[k]-p0[k])),d=[0,1,2].map(k=>f(p2[k]-p0[k]));
    const n=[f(e[1]*d[2]-d[1]*e[2]),f(e[2]*d[0]-d[2]*e[0]),f(e[0]*d[1]-d[0]*e[1])];   // 0x32db0: float32 normal, facing test in double
    const dot=(n[1]*p0[1]+n[0]*p0[0])+n[2]*p0[2];
    if(dot<0&&!keepBack)return null;   // keepBack: part 7 queues back faces too, as line-only items
    const cs=P.map(p=>code(p.c));
    if(cs[0]&cs[1]&cs[2])return null;
    if(cs[0]|cs[1]|cs[2]){P.forEach((p,i)=>p.fl=(fl>>i)&1); P=clip(P); if(!P)return null;}
    else P.forEach((p,i)=>p.fl=(fl>>i)&1);
    const vs=P.map(p=>{const iz=1/p.c[2];   // 0x33f70 projection
      const sx=f((256*p.c[0])*iz+255.5),sy=f(127.5-(128*p.c[1])*iz), v={sx,sy,x:sx,y:sy,fl:p.fl,uv:p.uv,iz:0,uz:0,vz:0};   // x, y: the names the rasterizers use
      if(tex){const k=f(f(0.01)/p.c[2]);v.iz=k;v.uz=f(k*p.uv[0]);v.vz=f(k*p.uv[1]);} return v;});
    const dep=f(((p(P,0)+p(P,1))+p(P,2))*f(1/3));   // 0x340a0
    const idx=rint(4095-dep*sc);
    return {idx,vs,fl,back:dot<0};
  }
  // render one frame t into surf (Uint32Array 512x256, the 0x36250 pass; target not cleared by the original, every pixel is covered by the dome)
  // The original never clears the target: a pixel the dome's rasterizer leaves uncovered (rare cracks between polygons) keeps the previous frame's final pixel.
  // So surf is also the INPUT: pass the previous composited frame (stepped playback = exact; after a seek render a frame shortly before t first).
  render(t,surf){
    const S={buf:surf,w:512,h:256,pitch:512};
    for(const it of this.items(t)){
      if(it.kind) texturedPoly(S,it.vs,{w:256},this.texSpan);
      else{ flatPoly(S,it.vs,addSpan(this.ramp3[it.li])); wire(it.vs,this.ramp,surf); }   // material colour = ramp[light index]
    }
  }
}
// Face j of a mesh for one pass: the same cull, outcode, clip and projection as Te2rb.face, without building objects for the faces that are dropped (most of them).
// C = camera-space vertices, F = face indices, UV = u, v per vertex or null; the other arguments as in face(). Returns {idx, vs, fl, back} or null.
export function meshFace(C,F,j,UV,tex,fl,sc,keepBack=false){
  const a=F[3*j],b=F[3*j+1],c=F[3*j+2], x0=C[3*a],y0=C[3*a+1],z0=C[3*a+2], x1=C[3*b],y1=C[3*b+1],z1=C[3*b+2], x2=C[3*c],y2=C[3*c+1],z2=C[3*c+2];
  const ex=f(x1-x0),ey=f(y1-y0),ez=f(z1-z0), dx=f(x2-x0),dy=f(y2-y0),dz=f(z2-z0);
  const dot=(f(ez*dx-dz*ex)*y0+f(ey*dz-dy*ez)*x0)+f(ex*dy-dx*ey)*z0;
  if(dot<0&&!keepBack) return null;
  const c0=outcode(x0,y0,z0),c1=outcode(x1,y1,z1),c2=outcode(x2,y2,z2);
  if(c0&c1&c2) return null;
  if(c0|c1|c2) return Te2rb.prototype.face([a,b,c].map(q=>({c:[C[3*q],C[3*q+1],C[3*q+2]],uv:UV?[UV[2*q],UV[2*q+1]]:null,fl:0})),tex,fl,sc,keepBack);
  const vertex=(q,x,y,z,edge)=>{ const iz=1/z, sx=f((256*x)*iz+255.5), sy=f(127.5-(128*y)*iz), v={sx,sy,x:sx,y:sy,fl:edge,uv:UV?[UV[2*q],UV[2*q+1]]:null,iz:0,uz:0,vz:0};
    if(tex){ const k=f(f(0.01)/z); v.iz=k; v.uz=f(k*UV[2*q]); v.vz=f(k*UV[2*q+1]); } return v; };
  const vs=[vertex(a,x0,y0,z0,fl&1),vertex(b,x1,y1,z1,fl>>1&1),vertex(c,x2,y2,z2,fl>>2&1)];
  return {idx:rint(4095-f(((z0+z1)+z2)*THIRD)*sc),vs,fl,back:dot<0};
}
const THIRD=f(1/3), p=(P,i)=>P[i].c[2];
const rint=x=>{const r=Math.round(x);return (r-x===0.5&&r%2!==0)?r-1:r;};   // round half to even (np.rint)
// Tube03 node matrix: axis permutation + node position; W[0] is not 0 but -5.0065154e-8, the float noise of the engine's rotation: what part7.js nodeMatrix gives
// for Tube03's 3DS rotation key (90 degrees about z), all 16 entries equal (Session 31). It moves the third column by 2 ulp at the real 53-bit precision.
export function worldTube(t){const W=new Float32Array(16);W[0]=-5.0065153800460394e-8;W[2]=-1;W[5]=1;W[8]=1;W[12]=t[0];W[13]=0;W[14]=t[1];W[15]=1;return W;}
function outcode(x,y,z){const nz=-z;let b=0;if(nz>x)b|=1;if(x>z)b|=2;if(nz>y)b|=4;if(y>z)b|=8;return b;}
const code=c=>outcode(c[0],c[1],c[2]);
// 0x329a0: new vertex t*B + (1-t)*A, t a double: products and sums stored as float32, t and 1-t rounded to float32 first
function lerpv(A,B,td){const t=f(td),o=f(1-td);
  return {c:[0,1,2].map(k=>f(f(t*B.c[k])+f(o*A.c[k]))),uv:A.uv?[0,1].map(k=>f(f(t*B.uv[k])+f(o*A.uv[k]))):null,fl:0};}
function clip(poly_){
  for(const [m,ax,sg] of [[1,0,-1],[2,0,1],[4,1,-1],[8,1,1]]){
    const out=[],n=poly_.length;
    for(let i=0;i<n;i++){
      const a=poly_[i],b=poly_[(i+1)%n],ia=!(code(a.c)&m),ib=!(code(b.c)&m);
      if(ia)out.push(a);
      if(ia!==ib){
        let num,den;
        if(sg<0){num=-a.c[2]-a.c[ax];den=(b.c[ax]-a.c[ax])+(b.c[2]-a.c[2]);}
        else{num=a.c[2]-a.c[ax];den=(b.c[ax]-a.c[ax])-(b.c[2]-a.c[2]);}
        const v=lerpv(a,b,num/den); v.fl=a.fl; out.push(v);   // new vertex carries the edge flag of the input vertex a
      }
    }
    poly_=out;
  }
  return poly_.length>=3?poly_:null;
}
// ---- wire: 0x3fcb0 (edges with flag bit) -> 0x300a0 clip+DDA setup -> 0x2ff80 AA additive line
export let WIRELOG=null;
// both: part 7's line pass draws edge i only when both of its vertices carry the flag
export function wire(vs,ramp,s32,both=false){
  const n=vs.length;
  for(let i=0;i<n;i++) if(vs[i].fl&&(!both||vs[(i+1)%n].fl)){const a=vs[i],b=vs[(i+1)%n]; const r=setup(a.sx,a.sy,b.sx,b.sy); if(r){if(WIRELOG)WIRELOG.push(r);drawLine(s32,ramp,r);}}
}
const cl=(v,hi)=>{v=v<=1?1:v;return v>=hi?hi:v;};
function clipLine(A,B,C,D,w,h){
  const hx=f(w-2),hy=f(h-2);
  let f0=(A<1?4:0)|(A>hx?8:0),f1=(C<1?4:0)|(C>hx?8:0);
  if(f0&f1)return null;
  if((f0|f1)&12){const m=(D-B)/(C-A),b=B-A*m;const A1=cl(A,hx),B1=f(A1*m+b),C1=cl(C,hx),D1=f(C1*m+b);A=A1;B=B1;C=C1;D=D1;}   // slope and intercept stay doubles
  f0=(B<1?1:0)|(B>hy?2:0);f1=(D<1?1:0)|(D>hy?2:0);
  if(f0&f1)return null;
  if((f0|f1)&3){const mi=(C-A)/(D-B),b=A-B*mi;const B1=cl(B,hy),A1=cl(f(mi*B1+b),hx),D1=cl(D,hy),C1=cl(f(mi*D1+b),hx);A=A1;B=B1;C=C1;D=D1;}
  return [A,B,C,D];
}
const PITCH=2048;
function setup(x0,y0,x1,y1,w=512,h=256){
  const r=clipLine(f(x0),f(y0),f(x1),f(y1),w,h); if(!r)return null;
  let [A,B,C,D]=r; const dx=f(C-A),dy=f(D-B); let xs=4,ys=PITCH;
  if(0>=dx){xs=-4;A=-A;C=-C;} if(0>=dy){ys=-PITCH;B=-B;D=-D;}
  let adx=Math.abs(dx),ady=Math.abs(dy),bound=h-2;
  if(ady>adx){[adx,ady]=[ady,adx];[xs,ys]=[ys,xs];[A,B]=[B,A];C=D;bound=w-2;}
  if(adx===0)return null;
  const q=ady/adx,sl=f(q),slope=Math.trunc(Math.min(q*4294967296,4294967295));   // 16.16-style 0.32 slope from the unrounded quotient
  const ai0=Math.trunc(A),ci=Math.trunc(C);let ai=ai0,cnt=ci-ai,v=0,mi=0;
  while(cnt>=0){const vr=(ai-A)*sl+B;v=f(vr);mi=Math.trunc(vr);if(mi<0)mi-=1;if(1<=Math.abs(mi)&&Math.abs(mi)<=bound)break;ai++;cnt--;}   // integer part from the register value, fraction from its float32 copy
  if(cnt<0)return null;
  const frac=Math.trunc((v-mi)*4294967296)%4294967296;   // low dword of the 64-bit fixed value
  return {a:mi*ys+ai*xs,cnt,frac:frac>>>0,xs,ys,slope};
}
function sat(p,t){const s=((p&0xfefeff)+t)>>>0,m=s&0x1010100;return (s|((m-(m>>>7))>>>0))>>>0;}
function drawLine(s32,ramp,{a,cnt,frac,xs,ys,slope}){
  let n=cnt,fr=frac,ms=ys;
  for(;;){
    const w=fr>>>24; let i=(a+ms)>>2; s32[i]=sat(s32[i],ramp[w]); i=a>>2; s32[i]=sat(s32[i],ramp[~w&255]);
    if(--n<0)break;
    fr+=slope; const carry=fr>4294967295; if(carry)fr-=4294967296; a+=xs; if(carry)a+=ms;
  }
}

// the pass pieces that do not depend on the Te2rb instance (used by part3.js): camera-space transform and the cull/clip/project of one face
export const xform=Te2rb.prototype.xform;
// ---- load-time mesh vertices (shared by the 3DS scenes; parts 4 and 7)
const AX=[0,2,1];   // 3DS (x, y, z) -> engine (x, z, y), rows and columns of the mesh matrix too (table 0x107968)
// 0x315f0: p*M with the y product stored as float32 first
export const xf315=(x,y,z,M,o,k)=>{ for(let j=0;j<3;j++) o[k+j]=((x*M[j]+f(y*M[4+j]))+z*M[8+j])+M[12+j]; };
// Load-time local vertices (0x34ee0..0x350d4): from the 0x4160 mesh matrix R|t, inv = T(-t) * R^T * S(1/diag(R R^T)) (float32 products, mm),
// then every 3DS vertex (axis-swapped) through 0x315f0 with inv; with a nonzero keyframer pivot p (3DS chunk 0xB013), inv = inv * T(-p).
export function localVertices(V,m,pivot=null){
  const R=mid(); for(let i=0;i<3;i++) for(let j=0;j<3;j++) R[4*i+j]=m[3*AX[i]+AX[j]];
  const RT=mid(); for(let i=0;i<3;i++) for(let j=0;j<3;j++) RT[4*i+j]=R[4*j+i];
  const P=mm(R,RT), S=mid(); S[0]=f(1/P[0]); S[5]=f(1/P[5]); S[10]=f(1/P[10]);
  const T=mid(); T[12]=-m[9+AX[0]]; T[13]=-m[9+AX[1]]; T[14]=-m[9+AX[2]];
  let inv=mm(mm(T,RT),S); const n=V.length/3, o=new Float32Array(V.length);
  if(pivot){ const Tp=mid(); Tp[12]=-pivot[AX[0]]; Tp[13]=-pivot[AX[1]]; Tp[14]=-pivot[AX[2]];
    inv=mm(inv,Tp); }   // keyframer pivot (0xB013), engine axes: inv * T(-pivot) (part 10: the other products orders tried leave 3655 items off)
  for(let i=0;i<n;i++) xf315(V[3*i+AX[0]],V[3*i+AX[1]],V[3*i+AX[2]],inv,o,3*i);
  return o;
}
