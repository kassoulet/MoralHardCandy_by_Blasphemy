// node tools/rastertest.mjs [te2rbStep] [p3Step] [nRandom]
// Differential test of the readable rasterizers (web/raster.js) against the instruction-level recompiles of the original routines (re/oracle/*_gen.js, offline only):
//   1. every textured (0x40660) and flat (0x3fd50) polygon of part 2 frames t=26.6..55.8 (step te2rbStep, default 0.4) and every flat polygon (span 0x834ce)
//      of part 3 frames k=0..95 (step p3Step, default 5): same span calls (all arguments) and same surface after each polygon;
//   2. nRandom (default 3000) random convex polygons of each kind, both vertex orders, random texture/material;
//   3. stretchBlit (0x2f8e0) vs the recompile: the te2rb flash call plus random centres/scales: same row-function arguments.
import fs from 'fs'; import zlib from 'zlib';
import {poly} from '../re/oracle/poly_gen.js'; import {fill} from '../re/oracle/fill_gen.js'; import {stretch} from '../re/oracle/stretch_gen.js';
import {setupMem,SURF,TEXB,spanFn,buildItem,addFill,buildFill} from '../re/oracle/poly.js';
import {texturedPoly,flatPoly,textureSpan,addSpan,halfAddSpan,stretchBlit} from '../web/raster.js';
import {Te2rb} from '../web/te2rb.js'; import {Part3,parseFx} from '../web/part3.js';
const te2Step=+(process.argv[2]||0.4), p3Step=+(process.argv[3]||5), NR=+(process.argv[4]||3000);
const W=512,H=256;
let fails=0, calls=0, polys=0;
const fail=(msg)=>{ if(fails++<10) console.log('FAIL',msg); };

// oracle and port side by side: oracle memory (flat, as the recompile wants it) and a plain Uint32Array surface
function rig(texBytes){
  const O=setupMem(texBytes), o32=new Uint32Array(O.mem,SURF,W*H), surf=new Uint32Array(W*H), S={buf:surf,w:W,h:H,pitch:W};
  const tex32=texBytes?new Uint32Array(O.mem,TEXB,256*256):null;
  return {O,o32,surf,S,tex32};
}
const same=(a,b)=>{ for(let i=0;i<a.length;i++) if(a[i]!==b[i]) return i; return -1; };
function cmpLogs(lo,lp,what){ calls+=lo.length;
  if(lo.length!==lp.length){ fail(`${what}: ${lo.length} oracle span calls vs ${lp.length}`); return; }
  for(let i=0;i<lo.length;i++) if(lo[i].join()!==lp[i].join()){ fail(`${what}: call ${i} oracle ${lo[i]} port ${lp[i]}`); return; } }
// one textured polygon: vs = [{x,y,uz,vz,iz}] float32
function texCase(R,vs,mask,reverse,what){
  const {O,o32,S}=R, lo=[], lp=[];
  const item=buildItem(O.m,vs.map(v=>[v.x,v.y,v.uz,v.vz,v.iz]));
  O.m.setInt32(0x203000+0xc,mask>>>16,true); O.m.setUint8(item+0x30,reverse?1:0);
  poly(O.m,item,0x1f0000,(m,id,a)=>{const r=[0,1,2,3,4,5,6,7].map(k=>m.getInt32(a+4*k,true)); lo.push([(r[0]-SURF)>>2,r[2],r[3],r[4],r[5],r[6]]); spanFn(m,a);});
  const sp=textureSpan(R.tex32,mask);
  texturedPoly(S,vs,{w:256},(buf,i,n,u,v,du,dv)=>{lp.push([i,n,u,v,du,dv]); sp(buf,i,n,u,v,du,dv);},reverse);
  cmpLogs(lo,lp,what); polys++;
  const d=same(o32,S.buf); if(d>=0){ fail(`${what}: surface differs at ${d%W},${d>>9}`); S.buf.set(o32); }
}
// one flat polygon: colour = material entry, kind 'add' (0x83301) or 'half' (0x834ce)
function flatCase(R,vs,colour,kind,reverse,what){
  const {O,o32,S}=R, lo=[], lp=[];
  const ramp=new Uint32Array(256); ramp[7]=colour;
  const item=buildFill(O.m,vs.map(v=>[v.x,v.y]),7,ramp); O.m.setUint8(item+0x30,reverse?1:0);
  const half=(m,a)=>{const M=new Uint32Array(m.buffer); let d=m.getInt32(a,true)>>>2; const c=m.getUint32(a+4,true),n=m.getInt32(a+8,true);
    for(let i=0;i<n;i++,d++){const x=M[d]>>>1&0x7f7f7f7f; let r=0; for(let k=0;k<32;k+=8) r|=Math.min(255,(x>>>k&255)+(c>>>k&255))<<k; M[d]=r>>>0;}};
  fill(O.m,item,0x1f0000,(m,id,a)=>{lo.push([(m.getInt32(a,true)-SURF)>>2,m.getInt32(a+8,true),m.getUint32(a+4,true)]); kind==='add'?addFill(m,a):half(m,a);});
  const sp=kind==='add'?addSpan(colour):halfAddSpan(colour);
  flatPoly(S,vs,(buf,i,n)=>{lp.push([i,n,colour]); sp(buf,i,n);},reverse);
  cmpLogs(lo,lp,what); polys++;
  const d=same(o32,S.buf); if(d>=0){ fail(`${what}: surface differs at ${d%W},${d>>9}`); S.buf.set(o32); }
}

// 1a. part 2
const d2=JSON.parse(fs.readFileSync('web/assets/te2rb.json')),tex=new Uint8Array(fs.readFileSync('web/assets/te2rb_tex.bin'));
const T=new Te2rb(d2,tex), R2=rig(tex);
let t0=Date.now(), n2=0;
for(let t=26.6;t<55.85;t+=te2Step){ n2++;
  for(const it of T.items(t)){
    if(it.kind) texCase(R2,it.vs.map(v=>({x:v.sx,y:v.sy,uz:v.uz,vz:v.vz,iz:v.iz})),0xff0000,false,`te2rb t=${t.toFixed(2)} tex item ${it.n}`);
    else flatCase(R2,it.vs.map(v=>({x:v.sx,y:v.sy})),T.ramp3[it.li],'add',false,`te2rb t=${t.toFixed(2)} flat item ${it.n}`);
  }
}
console.log(`part 2: ${n2} frames, ${polys} polygons, ${calls} span calls compared (${Date.now()-t0} ms); failures so far ${fails}`);
// 1b. part 3
const d3=JSON.parse(fs.readFileSync('web/assets/part3.json')),fx3=parseFx(new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part3_fx.bin'))));
const P3=new Part3(d3,fx3), R3=rig(null); let p0=polys, c0=calls, n3=0; t0=Date.now();
for(let k=1401;k<=1880;k+=p3Step*5){ n3++;   // frames of the real schedule (every p3Step*0.2 s) R3.o32.fill(0x233854); R3.surf.fill(0x233854);
  for(const e of P3.faces(k)) flatCase(R3,e.vs.map(v=>({x:v.sx,y:v.sy})),P3.mat[e.li],'half',false,`part3 k=${k} face ${e.n}`);
}
console.log(`part 3: ${n3} frames, ${polys-p0} polygons, ${calls-c0} span calls compared (${Date.now()-t0} ms); failures so far ${fails}`);

// 2. random convex polygons (inside the surface: the original does not clip here, its callers do)
let seed=12345; const rnd=()=>{seed=(Math.imul(seed,1103515245)+12345)>>>0; return seed/4294967296;};
const f=Math.fround;
function randPoly(){
  const n=3+Math.floor(rnd()*5), cx=20+rnd()*472, cy=10+rnd()*236, r=1+rnd()*Math.min(cx-1,510-cx,cy-1,254-cy,rnd()<0.3?6:200), a0=rnd()*6.283, vs=[];
  const angs=[]; for(let i=0;i<n;i++) angs.push(rnd()*6.283); angs.sort((a,b)=>a-b);
  for(const a of angs){ const z=0.5+rnd()*30, iz=f(0.01/z); vs.push({x:f(cx+r*Math.cos(a+a0)),y:f(cy+r*Math.sin(a+a0)*(rnd()<0.1?0:1)),iz,uz:f(iz*rnd()),vz:f(iz*rnd())}); }
  return vs;
}
const RT=rig(tex); p0=polys; c0=calls; t0=Date.now();
for(let i=0;i<NR;i++){ const vs=randPoly(), rev=rnd()<0.5;
  texCase(RT,vs,[0xff0000,0x7f0000,0x3f0000][i%3],rev,`random tex ${i}`);
  flatCase(RT,randPoly(),(rnd()*4294967296)>>>0,i&1?'add':'half',rnd()<0.5,`random flat ${i}`);
}
console.log(`random: ${polys-p0} polygons, ${calls-c0} span calls compared (${Date.now()-t0} ms); failures so far ${fails}`);

// 3. stretch blit
{ const m=new DataView(new ArrayBuffer(1<<21)); m.setFloat64(0x102b2e,0.5,true); m.setFloat64(0x102b36,65536,true); m.setFloat64(0x102b3e,-1,true);
  const VD=0x1e0000,VS=0x1e0040,STK=0x1f0000,DB=0x1000,SB=0x180000; let ns=0;
  const view=(a,w,h,p,b)=>{m.setInt32(a,w,true);m.setInt32(a+4,h,true);m.setInt32(a+8,p,true);m.setInt32(a+0x10,b,true);};
  const cases=[[1,256,256,128,512,1]];
  for(let i=0;i<2000;i++) cases.push([1+Math.floor(rnd()*300),1+Math.floor(rnd()*300),f(rnd()*700-100),f(rnd()*400-80),f(rnd()<0.5?rnd()*3:rnd()*600),f(rnd()<0.5?rnd()*3:rnd()*300)]);
  for(const [sw,sh,cx,cy,sx,sy] of cases){
    view(VD,W,H,W*4,DB); view(VS,sw,sh,sw*4,SB);
    m.setInt32(STK,0,true); [cx,cy,sx,sy].forEach((v,i)=>m.setFloat32(STK+4+4*i,v,true)); m.setInt32(STK+20,0x827b2,true);
    let lo=null, lp=null;
    stretch(m,VD,STK,(mm,id,a)=>{const r=[0,1,2,3,4,5,6,7].map(k=>mm.getInt32(a+4*k,true)); lo=[(r[0]-DB)>>2,r[2],r[3],r[4],r[5],r[6],r[7]];},VS);
    stretchBlit({w:W,h:H,pitch:W},{w:sw,h:sh,pitch:sw},cx,cy,sx,sy,(...a)=>{lp=a;});
    ns++; if(String(lo)!==String(lp)) fail(`stretch ${[sw,sh,cx,cy,sx,sy]}: oracle ${lo} port ${lp}`);
  }
  console.log(`stretch: ${ns} cases compared; failures so far ${fails}`);
}
console.log(fails?`${fails} FAILURES`:'all exact');
process.exit(fails?1:0);
