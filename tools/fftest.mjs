// [URL_=https://..] node tools/fftest.mjs GOLD [T1,T2,..] : Firefox (headless, WebDriver BiDi, no driver needed) test of the player: seek to each T, wait for the frame,
// (FPS_=50: open the page with ?fps=50 and compare with the picture floor(T*50) of the node port, tools/portparts.mjs, itself compared with the recompile by tools/portrate.mjs; GOLD is not read then)
// compare the canvas with GOLD/frames.zl frame floor(T/0.04) (re/gold.py output), or GOLD/kNNNNN.bgrx.z (tools/rcframes.mjs output). URL_ = test that page instead of the local web/. Snap Firefox cannot read /tmp: the throwaway profile goes in ~/snap/firefox/common.
import {spawn} from 'child_process';import fs from 'fs';import http from 'http';import path from 'path';import zlib from 'zlib';
const root=new URL('../web',import.meta.url).pathname, FPS_=process.env.FPS_, RATE=+(await import('../web/grid.js')).setRate(+FPS_);   // an unknown FPS_ must behave as the default
const port=RATE!==25?await (await import('./portparts.mjs')).portParts(RATE):null, psurf=new Uint32Array(512*256);
// picture k of the node port, as after a seek (part 2: one warm-up picture on black)
const portPicture=k=>{ const i=Math.max(0,port.table.findIndex(p=>k>=p.K0&&k<=p.K1)); if(i===1){ psurf.fill(0); port.render[1](k-1,psurf); } port.render[i](k,psurf); return Buffer.from(psurf.buffer); };
const srv=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end();return;}const m={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm'};r.writeHead(200,{'content-type':m[path.extname(p)]||'application/octet-stream'});r.end(q.method==='HEAD'?undefined:d);});}).listen(0);
const PORT=9800+Math.floor(Math.random()*100), prof=fs.mkdtempSync(process.env.HOME+'/snap/firefox/common/mhc-test-');
fs.writeFileSync(prof+'/user.js','user_pref("media.autoplay.default", 0);\nuser_pref("media.volume_scale", "0.0");\nuser_pref("media.autoplay.blocking_policy", 0);\n');   // let the script-clicked Play start the AudioContext (music clock)
const ff=spawn('firefox',['--headless','--remote-debugging-port='+PORT,'--profile',prof,'--no-remote'],{stdio:['ignore','ignore','pipe']});
let ws=null;for(let i=0;i<60&&!ws;i++){await new Promise(r=>setTimeout(r,1000));try{const w=new WebSocket(`ws://127.0.0.1:${PORT}/session`);await new Promise((r,j)=>{w.onopen=r;w.onerror=j;});ws=w;}catch(e){}}
let id=0;const pend={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id])pend[d.id](d);else if(d.method==='log.entryAdded')console.log('LOG',d.params.level,(d.params.text||'').slice(0,200));};
const send=(method,params={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method,params}))});
await send('session.new',{capabilities:{}});await send('session.subscribe',{events:['log.entryAdded']});
const ctx=(await send('browsingContext.getTree',{})).result.contexts[0].context;
const ev=async e=>{const r=await send('script.evaluate',{expression:e,target:{context:ctx},awaitPromise:true});return r.result?.result?.value??r;};
await send('browsingContext.navigate',{context:ctx,url:(process.env.URL_||`http://localhost:${srv.address().port}/index.html`)+(FPS_?'?fps='+FPS_:''),wait:'complete'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<300&&!(await ev('window.portReady===true'));i++)await wait(500);
console.log('portReady',await ev('window.portReady===true'));
const G=process.argv[2]+'/frames.zl',HASZL=fs.existsSync(G),gfd=HASZL?fs.openSync(G,'r'):null,goff=[];{let o=0;const h=Buffer.alloc(4),sz=HASZL?fs.fstatSync(gfd).size:0;while(HASZL&&o+4<=sz){fs.readSync(gfd,h,0,4,o);const n=h.readUInt32LE(0);if(o+4+n>sz)break;goff.push([o+4,n]);o+=4+n;}}
let bad=0; const shown=()=>ev('JSON.stringify(window.mhcShown())').then(JSON.parse);
{const s=await shown();console.log('rate',s.fps);if(s.fps!==RATE)bad++;}
for(const T of (process.argv[3]||'150.0,20.0').split(',').map(Number)){
  await ev(`(()=>{const e=document.getElementById("seek");e.value=${T*10};e.dispatchEvent(new Event("input"));})()`);
  let msg='';for(let i=0;i<240;i++){await wait(500);msg=await ev('document.getElementById("msg").textContent');if(!/computing/.test(msg))break;}
  await wait(500);
  const px=await ev(`(()=>{const c=document.querySelector("canvas"),d=c.getContext("2d").getImageData(0,64,512,256).data;let s='';for(let i=0;i<d.length;i+=4)s+=String.fromCharCode(d[i],d[i+1],d[i+2]);return btoa(s);})()`);
  const a=Buffer.from(px,'base64'),k=Math.floor(T*RATE+1e-9);let g;if(port)g=portPicture(k);else if(HASZL){const [o,n]=goff[k],z=Buffer.alloc(n);fs.readSync(gfd,z,0,n,o);g=zlib.inflateSync(z);}else g=zlib.inflateSync(fs.readFileSync(`${process.argv[2]}/k${String(k).padStart(5,'0')}.bgrx.z`));
  let d=0;for(let i=0;i<512*256;i++)if(a[3*i]!==g[4*i+2]||a[3*i+1]!==g[4*i+1]||a[3*i+2]!==g[4*i])d++;
  console.log('T',T,'frame',k,'msg',JSON.stringify(msg),'differing pixels',d);if(d)bad++;
}
// play / pause: time advances while playing, holds while paused
const cur=()=>ev('+document.getElementById("seek").value/10');
await ev('document.getElementById("pp").click()');await wait(4000);const s0=await shown(),w0=performance.now();await wait(1000);const s1=await shown();console.log('pictures per second while playing:',((s1.drawn-s0.drawn)*1000/(performance.now()-w0)).toFixed(1),'load average',(await import('os')).loadavg()[0].toFixed(1));const a1=await cur();const src=await ev('window.clockSource&&window.clockSource()');console.log('clock source while playing:',src);if(!String(src).startsWith('music'))bad++;await ev('document.getElementById("pp").click()');await wait(300);const b1=await cur();await wait(2000);const b2=await cur();
console.log('play: t',a1,'after 5 s from',(process.argv[3]||'150.0,20.0').split(',').pop(),'; paused at',b1,b2);if(!(a1>+(process.argv[3]||'20').split(',').pop()+2&&b1===b2))bad++;
ff.kill();srv.close();fs.rmSync(prof,{recursive:true,force:true});process.exit(bad?1:0);
