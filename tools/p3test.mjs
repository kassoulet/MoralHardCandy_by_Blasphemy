// node tools/p3test.mjs - web/part3.js state replay + deform + normals + light index vs the emulator dump re/golden/p3dump.json (re/probe_p3dump.py)
import fs from 'fs';
import {replay,deform} from '../web/part3.js';
const d=JSON.parse(fs.readFileSync('web/assets/part3.json')),g=JSON.parse(fs.readFileSync('re/golden/p3dump.json'));
const u8=s=>new Uint8Array(Buffer.from(s,'base64')), f32=s=>{const b=u8(s);return new Float32Array(b.buffer,b.byteOffset,b.length/4);};
const src=f32(d.v),st=replay(d.ev);
let bad=0,badF=0;
for(let k=0;k<96;k++){
  const key=(56.2+0.2*k).toFixed(1),G=g.frames[key]; if(!G){console.log('no golden',key);continue;}
  const V=deform(src,st[k]),gv=f32(G.v); let n=0,first=-1,md=0; for(let i=0;i<V.length;i++) if(V[i]!==gv[i]){n++;if(first<0)first=i;md=Math.max(md,Math.abs(V[i]-gv[i]));}
  if(n){bad++; if(badF<8){badF++;console.log(`frame ${key}: ${n} vertex floats differ (max ${md}), first ${first}: ${V[first]} vs ${gv[first]}; Rf=${st[k].Rf} amp=${st[k].amp}`);}}
}
console.log(bad?`deform: ${bad}/96 frames differ`:'deform: all 96 frames exact');
// normals and light index from the dumped (deformed) vertices, then from our own deform
import {normals,lightIdx} from '../web/part3.js';
const F=new Uint16Array(u8(d.f).buffer.slice(0)),thr=f32(d.thr);
let nb=0,ib=0,nbo=0,ibo=0,tot=0;
for(let k=0;k<96;k++){
  const G=g.frames[(56.2+0.2*k).toFixed(1)]; const gn=f32(G.nrm),gi=u8(G.idx);
  const N=normals(f32(G.v),F); for(let i=0;i<N.length;i++) if(N[i]!==gn[i]) nb++;
  const I=lightIdx(gn,st[k].L,thr); for(let i=0;i<I.length;i++) if(I[i]!==gi[i]) ib++;
  const V=deform(src,st[k]),N2=normals(V,F),I2=lightIdx(N2,st[k].L,thr); for(let i=0;i<N2.length;i++) if(N2[i]!==gn[i]) nbo++; for(let i=0;i<I2.length;i++) if(I2[i]!==gi[i]) ibo++;
  tot+=gi.length;
}
console.log(`normals (dumped verts): ${nb} floats differ; idx from dumped normals: ${ib}/${tot} differ; own pipeline: normals ${nbo} floats, idx ${ibo}/${tot} differ`);
// camera matrix handed to 0x36250 and light vector handed to 0x366d0 (captured call args)
const cm=JSON.parse(fs.readFileSync('re/golden/p3cam.json')); let cb=0,lb=0;
for(let k=0;k<96;k++){ for(let i=0;i<16;i++) if(Math.fround(cm.cam[k][i])!==st[k].cam[i]) cb++; for(let i=0;i<3;i++) if(Math.fround(cm.L[k][i])!==st[k].L[i]) lb++; }
console.log(`camera matrix floats differing: ${cb}; light vector floats differing: ${lb}`);
