// usage: K0=4145 node tools/rchook.mjs RCP 4145 4623 tools/hk_p10tex.mjs /dev/null  -> ~/tmp/claude/moralhardcandy-agent/s25/tex.json; then node tools/mkp10tex.mjs ~/tmp/claude/moralhardcandy-agent/s25/tex.json
// textures of part 10 by port mesh index: at each 0x3d520 entry, port lists vs original lists give mesh index -> material pointer;
// dump material +0xc (mask), image (+0x18: w, h, pixels +0x10) as 256*h dwords (the drawer's stride) at first sight; recheck every 40 frames
import fs from 'fs';
const W='/home/gautier/SynologyDrive/code/current/demoports/_done/moralhardcandy-patched/web/';
const {Part10}=await import(W+'part10.js'); const {insertPolygon,insertVolumePolygon}=await import(W+'sbuffer.js');
const P=new Part10(JSON.parse(fs.readFileSync(W+'assets/part10.json')));
export const fns=[0x3d520];
const I=(R,a)=>R.dv.getInt32(a,true);
let k=+process.env.K0; const tex={}; let changed=0;
function dump(R,mat){ const img=I(R,mat+0x18), w=I(R,img), h=I(R,img+4), pix=I(R,img+0x10), n=Math.max(w*h,256*h), d=new Uint32Array(n);
  for(let i=0;i<n;i++) d[i]=R.dv.getUint32(pix+4*i,true); return {w,h,mask:I(R,mat+0xc),d:Buffer.from(d.buffer).toString('base64')}; }
export function enter(a,R,r){ const ctx=r.eax, base=I(R,ctx+0x10);
  const rows=Array.from({length:256},()=>[]); const [p0]=P.items(k);
  for(const it of p0) insertPolygon(rows,it.vs.map(v=>({x:v.sx,y:v.sy,uz:v.uz,vz:v.vz,iz:v.iz})),it.back,it.mi);
  for(let y=0;y<256;y++){ let p=I(R,base+4*y); for(const s of rows[y]){ if(!p) break; const mat=I(R,p+32);
      if(!tex[s.mat]) tex[s.mat]={ptr:mat,...dump(R,mat)}; else if(k%40===0&&tex[s.mat].ptr===mat&&dump(R,mat).d!==tex[s.mat].d) changed++;
      p=I(R,p+0x28); } }
  k++; return null; }
export function leave(a,R,c){ if(k>4623){ fs.writeFileSync(process.env.HOME + '/tmp/claude/moralhardcandy-agent/s25/tex.json',JSON.stringify(tex)); console.log('textures',Object.keys(tex).length,'changed on recheck',changed); } }
