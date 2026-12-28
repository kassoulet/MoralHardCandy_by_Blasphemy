// usage: K0=4145 node tools/rchook.mjs RCP 4145 4623 tools/hk_p10lists.mjs OUT.json  (K0 = first part-10 frame: the hook counts 0x3d520 calls from it)
// end to end, in process: at 0x3d520 entry (all items inserted), the context's three list sets vs the port's, built from Part10.items(k)
// (web/part10.js: camera, matrices, face items) through web/sbuffer.js. Materials: the port's mesh index is mapped to the original's
// material pointer on first sight; a second pointer for the same mesh counts as a conflict.
import fs from 'fs';
import { setRate } from '../web/grid.js'; setRate(25);   // the reference frames are drawn 25 a second
const W='/home/gautier/SynologyDrive/code/current/demoports/_done/moralhardcandy-patched/web/';
const {Part10}=await import(W+'part10.js'); const {insertPolygon,insertVolumePolygon}=await import(W+'sbuffer.js');
const P=new Part10(JSON.parse(fs.readFileSync(W+'assets/part10.json')));
export const fns=[0x3d520];
const F=(R,a)=>R.dv.getFloat32(a,true), I=(R,a)=>R.dv.getInt32(a,true);
let k=+process.env.K0; const map=new Map(); let conflicts=0, shown=0;
function lists(R,ctx){ return [0x10,0x14,0x18].map(L=>{ const base=I(R,ctx+L), rows=[];
  for(let y=0;y<256;y++){ const r=[]; let p=I(R,base+4*y);
    while(p){ r.push({x0:I(R,p),x1:I(R,p+4),uz:F(R,p+8),vz:F(R,p+12),duz:F(R,p+16),dvz:F(R,p+20),iz:F(R,p+24),diz:F(R,p+28),mat:I(R,p+32)}); p=I(R,p+0x28); }
    rows.push(r); }
  return rows; }); }
const key=(r,m)=>r.map(s=>[s.x0,s.x1,s.uz,s.vz,s.duz,s.dvz,s.iz,s.diz,m?m(s.mat):s.mat].join(',')).join(';');
export function enter(a,R,r){ const ctx=r.eax, G=lists(R,ctx);
  const rows=[[],[],[]].map(()=>Array.from({length:256},()=>[]));
  const [p0,p1]=P.items(k);
  for(const it of p0) insertPolygon(rows[0],it.vs.map(v=>({x:v.sx,y:v.sy,uz:v.uz,vz:v.vz,iz:v.iz})),it.back,it.mi);
  for(const it of p1) insertVolumePolygon(rows[0],rows[1],rows[2],it.vs.map(v=>({x:v.sx,y:v.sy,uz:v.uz,vz:v.vz,iz:v.iz})),it.back,it.mi);
  // material identity: port mesh index -> original pointer
  const d=[0,0,0]; let spans=[0,0,0];
  for(let L=0;L<3;L++) for(let y=0;y<256;y++){ const A=rows[L][y], B=G[L][y]; spans[L]+=B.length;
    if(A.length===B.length) A.forEach((s,i)=>{ if(!map.has(s.mat)) map.set(s.mat,B[i].mat); else if(map.get(s.mat)!==B[i].mat) conflicts++; });
    if(key(A,m=>map.get(m))!==key(B)){ d[L]++; if((!process.env.ONLY||k==+process.env.ONLY)&&shown<+(process.env.SHOW||3)){ shown++; const a=key(A,m=>map.get(m)).split(';'), b=key(B).split(';'); let i=0; while(i<a.length&&a[i]===b[i]) i++; console.log('k',k,'L',L,'y',y,'n',a.length,b.length,'first diff',i,'\n port',a.slice(Math.max(0,i-1),i+2).join(' | '),'\n orig',b.slice(Math.max(0,i-1),i+2).join(' | ')); } } }
  return [k++,d,spans,conflicts]; }
export function leave(a,R,c){ return c; }
