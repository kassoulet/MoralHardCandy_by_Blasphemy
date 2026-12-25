// Part 7 (lysobj.3ds, frames 3105.., t >= 124.14 s): port of the part's frame function 0x295c0 (x87 at 53 bits, CW 0x127f). IN PROGRESS: camera, the meshes' local vertices and node matrices.
// 0x295c0: dT = t - start, fr = float(dT*35); 0x43590 background (bluebg.png); per object a spin ry(dT*rate + phase) (0x3abc0, 0x32310); 0x36480
//   keyframes; 0x36810 view of the active camera; 0x3b090/0x3b170/0x315f0 light; 0x2fe70 line ramp (0.35, 0.19, 0.041); 0x36250 pass (flat polygons,
//   wire edges with the AA line 0x2ff80); then sprites (0x31030) by event flags and a caption per camera.
// Event handler 0x29500 (music rows): 0x1920 camera index 0; 0x1a20 "camera02" (0x36460) and caption 1; 0x1b20 "camera03" and caption 2;
//   0x1a20/0x1a2a/0x1a2f show three sprites, 0x1b10 hides them.
import {FT} from './grid.js';
import {gradient} from './raster.js';
import {hermite,viewMatrix,localVertices,mm,xform,meshFace,wire} from './te2rb.js';
import {sin as xsin,cos as xcos,atan2 as xatan2} from './libm.mjs';
import {normals,lightIdx} from './part3.js';
import {flatPoly,addSpan,halfAddSpan,scale3,wrapAdd3} from './raster.js';
const f=Math.fround;
// 0x3b8b0: quaternion (a, b, c, d) -> 3x3 rows (read from the x87 listing: which products stay in registers and which go through float32)
export function quatMat(a,b,c,d){
  const n=f(((b*b+c*c)+d*d)+a*a), s=n!==0?f(2/n):1;
  const B=b*s, C=f(c*s), D=f(d*s);
  const aB=f(a*B), aC=f(a*C), aD=f(a*D), bB=b*B, bC=b*C, bD=f(b*D), cC=c*C, cD=c*D, dD=f(d*D);
  return [f(1-(cC+dD)), f(bC+aD), f(bD-aC), f(f(bC)-aD), f(1-(bB+dD)), f(cD+aB), f(bD+aC), f(f(cD)-aB), f(1-(f(bB)+f(cC)))];
}
// node matrix of a mesh with one key per track (0x385f0 -> 0x3b8b0 -> 0x3bfa0, then 0x32390: S(scale) * R * T(position)); the load turns the 3DS
// angle-axis key into q = (cos(angle/2), sin(angle/2) * axis in engine order (x, z, y)), each stored as float32
export function nodeMatrix(rot,pos,scl){
  const [ang,x,y,z]=rot, h=ang/2, s=xsin(h), m=quatMat(f(xcos(h)),f(s*x),f(s*z),f(s*y));
  const R=new Float32Array(16); R.set(m.slice(0,3),0); R.set(m.slice(3,6),4); R.set(m.slice(6,9),8); R[15]=1;
  const T=new Float32Array(16); T[0]=T[5]=T[10]=T[15]=1; T[12]=pos[0]; T[13]=pos[2]; T[14]=pos[1];
  const S=new Float32Array(16); S[0]=scl[0]; S[5]=scl[2]; S[10]=scl[1]; S[15]=1;   // scale key (-1 on mirrored meshes)
  return mm(mm(S,R),T);
}
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};

export let START=124.14, FIRST_FRAME=3105, LAST_FRAME=3704;   // last frame measured: the last call of 0x295c0 (hook)
let ROW_CAM2=136.94, ROW_CAM3=141.74;   // music rows 0x1a20 and 0x1b20 (re/golden/rows.json)
let ROW_1920=132.14, ROW_1A2A=137.94, ROW_1A2F=138.44, ROW_1B10=140.14;   // the other rows the event handler 0x29500 reacts to
// spins set by the init 0x28c70 (doubles at obj+0x70 phase, +0xa8 rate): mesh -> [phase, rate]; angle = float32(dT*rate + phase), ry (0x3abc0)
const SPIN={Cylinder01:[12.3,0.441],Tube07:[43.2,-0.645],Tube16:[74.5,0.346],Tube17:[34.5,-0.576],Tube18:[98.5,-0.234],Tube19:[23.4,0.765],Tube20:[34.4,-0.315]};
const ry=a=>{const s=f(xsin(a)),c=f(xcos(a)),m=new Float32Array(16);m[0]=c;m[2]=-s;m[5]=1;m[8]=s;m[10]=c;m[15]=1;return m;};
export const PROJ=(()=>{const m=new Float32Array(16);m[0]=f(0.6);m[5]=f(1.2);m[10]=m[15]=1;return m;})();   // projection scale of the 3D context
function normCols(M){const S=new Float32Array(16);S[15]=1; for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
// Load-time mesh preparation: the init flips the winding of tube15 (0x34510 swaps vertices 1 and 2 of every face); edge masks for the line pass
// (0x34d70 welds vertices with equal positions, 0x34a70 finds the face across each edge, 0x34560 with threshold 0.5 set by 0x36690):
// edge e of face j is drawn when no face shares it, or when the face across has a higher index and the angle between the two face normals
// (acos of the normalised dot product, Watcom acos 0x54ebc) exceeds 0.5 rad.
function prepare(m){
  if(m.name==='Tube15'){ m.f0=m.f.slice(); for(let j=0;j<m.f.length;j+=3){ const a=m.f[j+1]; m.f[j+1]=m.f[j+2]; m.f[j+2]=a; } }   // face normals (light) keep the original winding
  const V=m.local, N=normals(V,m.f), nf=m.f.length/3, pk=a=>V[3*a]+','+V[3*a+1]+','+V[3*a+2], E=new Map();
  for(let j=0;j<nf;j++) for(let e=0;e<3;e++){ const a=pk(m.f[3*j+e]), b=pk(m.f[3*j+(e+1)%3]), k=a<b?a+'|'+b:b+'|'+a; if(!E.has(k)) E.set(k,[]); E.get(k).push(j); }
  m.edges=new Uint8Array(nf);
  for(let j=0;j<nf;j++) for(let e=0;e<3;e++){ const a=pk(m.f[3*j+e]), b=pk(m.f[3*j+(e+1)%3]), k=a<b?a+'|'+b:b+'|'+a;
    const nb=E.get(k).find(x=>x!==j); let on=nb===undefined;
    if(!on&&nb>j){ let c=f((N[3*j]*N[3*nb]+N[3*j+1]*N[3*nb+1])+N[3*j+2]*N[3*nb+2]); c=c<-1?-1:c>1?1:c; on=f(Math.PI/2-xatan2(c,Math.sqrt(1-c*c)))>0.5; }
    if(on) m.edges[j]|=1<<e; }
  return m;
}
// back faces are queued too: as line-only items (item +0x30 set, 0x3fd20 skips the fill), except on vinduer01 (half-add material, drawn by
// another item class without the line pass), whose back faces are filled like its front faces (both observed in the original's items)
// 0x31030 at opacity 1: the image's drawn runs through row fn A 0x82e05, dst = ((dst*sa)>>8) + src per byte (wrapping), sa = byte 3 of the source
export function blit(surf,sp,x,y){
  for(let yy=Math.max(0,y);yy<Math.min(256,y+sp.h);yy++) for(let xx=Math.max(0,x);xx<Math.min(512,x+sp.w);xx++){
    const j=(yy-y)*sp.w+xx-x; if(!sp.m[j]) continue; const s=sp.d[j], i=yy*512+xx; surf[i]=wrapAdd3(scale3(surf[i],s>>>24),s); }
}
const DEPTHK=f(4096/1200);   // far distance 1200 (init: 0x36190 with 1200.0)
// the four colour tables, built by the init 0x28c70 with 0x43880 gradients (part10.js gradient) and the palette filter 0x43990 at 0.7
// (byte = trunc(byte * f(0.7)), the product not rounded to float32): black -> (255, 110, 10) over 0..255, filtered; black -> (40, 60, 80) over 0..127 ->
// (140, 160, 180) over 128..255, filtered; black -> (220, 110, 20) over 64..255, filtered; black -> (200, 200, 200) over 64..255. Equal to the tables
// read from memory before (256/256 entries each, Session 28)
const TABLES=(()=>{ const mk=g=>{ const p=new Uint32Array(256); gradient(p,[0,0,0],[0,0,0],0,256); for(const a of g) gradient(p,...a); return p; };
  const filt=p=>p.map(v=>{ let r=0; for(let c=0;c<24;c+=8) r|=Math.min(255,Math.trunc((v>>>c&255)*f(0.7)))<<c; return r>>>0; });
  return [filt(mk([[[0,0,0],[255,110,10],0,256]])), filt(mk([[[0,0,0],[40,60,80],0,128],[[40,60,80],[140,160,180],128,128]])),
    filt(mk([[[0,0,0],[220,110,20],64,192]])), mk([[[0,0,0],[200,200,200],64,192]])]; })();
export class Part7{
  constructor(d,fx,sched){
    if(sched){ START=sched.start; FIRST_FRAME=sched.first; LAST_FRAME=sched.last; const at=pos=>sched.rows.find(r=>r[0]===pos)[2];   // another music schedule (schedule.js)
      ROW_CAM2=at(0x1a20); ROW_CAM3=at(0x1b20); ROW_1920=at(0x1920); ROW_1A2A=at(0x1a2a); ROW_1A2F=at(0x1a2f); ROW_1B10=at(0x1b10); }
    const bg=fx; let o=512*256*3; this.spr={}; for(const s of d.sprites||[]){ const n=s.w*s.h; this.spr[s.off]={w:s.w,h:s.h,d:new Uint32Array(fx.slice(o,o+4*n).buffer),m:fx.slice(o+4*n,o+5*n)}; o+=5*n; }
    this.ramp=new Uint32Array(256); for(let i=0;i<256;i++){const r=Math.min(255,Math.trunc(f(0.35)*i)),g=Math.min(255,Math.trunc(f(0.19)*i)),b=Math.min(255,Math.trunc(f(0.041)*i)); this.ramp[i]=((r<<16|g<<8|b)&0xfefeff)>>>0;}   // 0x2fe70(0.35, 0.19, 0.041)
    this.cams=d.cams; this.bg=bg; this.tables=TABLES;   // the init's gradients
    this.meshes=(d.meshes||[]).map(M=>prepare({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f)),node:M.rot?nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f)):null,f:new Uint16Array(b64(M.f)),ff:new Uint8Array(b64(M.ff)),mat:new Uint8Array(b64(M.mat)),table:M.table})); }
  camera(t){ return t>=ROW_CAM3?'Camera03':t>=ROW_CAM2?'Camera02':'Camera01'; }
  // per mesh: world (spin * node, 0x32390) * (view * projection), the matrix 0x31690 transforms its local vertices with
  worlds(k){ const dT=k*FT-START; return this.meshes.map(m=>{ const sp=SPIN[m.name]; return sp?mm(ry(f(sp[1]*dT+sp[0])),m.node):m.node; }); }
  matrices(k){ const Vp=mm(this.view(k),PROJ); return this.worlds(k).map(W=>mm(W,Vp)); }
  // 0x36250 face pass: per mesh, faces culled/clipped/projected by the te2rb face code, depth bucket rint(4095 - depth*4096/1200)
  items(k){ const Ms=this.matrices(k), q=[];
    this.meshes.forEach((m,mi)=>{ const C=xform(m.local,Ms[mi]);
      for(let j=0;j<m.f.length/3;j++){
        const r=meshFace(C,m.f,j,null,false,m.edges[j],DEPTHK,true); if(r&&r.idx>=0&&r.idx<4096) q.push({idx:r.idx,n:q.length,mi,j,mat:m.mat[j],vs:r.vs,fl:r.fl,back:r.back}); } });
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);
    return q; }
  // light index per face (0x347e0): local face normals (0x34150) turned by normCols of the node matrix (no spin), dotted with the fixed light (1, 0, 0)
  lightIdx(){ return this.li??=this.meshes.map(m=>{ const R=Float32Array.from(m.node); R[12]=R[13]=R[14]=0; return lightIdx(xform(normals(m.local,m.f0||m.f),normCols(R)),[1,0,0]); }); }
  render(k,surf){
    const W=512,H=256,bg=this.bg, S={buf:surf,w:W,h:H,pitch:W}, LI=this.lightIdx();
    for(let i=0;i<W*H;i++) surf[i]=(bg[3*i]<<16|bg[3*i+1]<<8|bg[3*i+2])>>>0;   // 0x43590
    for(const it of this.items(k)){ const m=this.meshes[it.mi], c=this.tables[m.table][LI[it.mi][it.j]];
      if(!it.back||m.table===1) flatPoly(S,it.vs,m.table===1?halfAddSpan(c):addSpan(c),it.back); if(m.table!==1) wire(it.vs,this.ramp,surf); }   // no lines on vinduer01 (half-add material: observed, the reason is not traced)
    // sprites (0x31030, opacity 1) by the event flags of 0x29500
    const t=k*FT, sp=(key,x,y)=>blit(surf,this.spr[key],x,y);
    if(t<ROW_CAM2) sp('38',0,0);                                  // +0x3c: set by the init, cleared by 0x1a20
    if(t>=ROW_CAM3) sp('40',0,0);                                 // +0x44: set by 0x1b20
    const c=this.spr['48'], cx=(W-c.w)>>1, cy=(H-c.h)>>1;
    if(t<ROW_1B10){ if(t>=ROW_CAM2) sp('48',cx-160,cy); if(t>=ROW_1A2A) sp('48',cx,cy); if(t>=ROW_1A2F) sp('48',cx+160,cy); }   // +0x4c/+0x4d/+0x4e
    if(t>=ROW_1920) sp(t>=ROW_CAM3?'ec':t>=ROW_CAM2?'e8':'e4',0,0);   // caption of camera index +0xf0
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;
    return surf;
  }
  // 0x36810: the te2rb camera code (hermite on the active camera's keys, roll = its one 3DS roll key)
  view(k){ const t=k*FT, fr=f((t-START)*35), c=this.cams[this.camera(t)];
    return viewMatrix(hermite(c.pos,fr,3),hermite(c.tgt,fr,3),f(c.roll)); }
}
