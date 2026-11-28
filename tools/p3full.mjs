// node tools/p3full.mjs [t1,t2,...] [rawdir] - full part-3 frame (web/part3.js) vs the emulator's golden surface (re/golden/raw3/tTTTT.TTT.rgb, see tools/mkraw.py on re/golden/p3full)
import fs from 'fs'; import zlib from 'zlib';
import {Part3,parseFx,FIRST,STEP} from '../web/part3.js';
const ts=(process.argv[2]||'56.2,58,60,63.2,64,70,75.2').split(',').map(Number),dir=process.argv[3]||'re/golden/raw3';
const d=JSON.parse(fs.readFileSync('web/assets/part3.json')),fx=parseFx(new Uint8Array(zlib.inflateSync(fs.readFileSync('web/assets/part3_fx.bin'))));
const P=new Part3(d,fx),surf=new Uint32Array(512*256);
for(const tn of ts){ const k=Math.round((tn-FIRST)/STEP); const t0=Date.now(); P.render(k,surf); const ms=Date.now()-t0;
  const name=(FIRST+STEP*k).toFixed(3).padStart(8,'0'), g=fs.readFileSync(`${dir}/t${name}.rgb`); let bad=0,maxd=0,first=-1,sum=0;
  for(let i=0;i<512*256;i++){const p=surf[i],dd=Math.max(Math.abs((p>>>16&255)-g[3*i]),Math.abs((p>>>8&255)-g[3*i+1]),Math.abs((p&255)-g[3*i+2])); if(dd){bad++;sum+=dd;if(first<0)first=i;maxd=Math.max(maxd,dd);}}
  console.log(`t=${name} (k=${k}): ${bad} differing px (max diff ${maxd}${bad?`, first ${first%512},${first>>9}`:''}); ${ms} ms`);
}
