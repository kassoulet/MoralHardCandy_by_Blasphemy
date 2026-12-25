// node tools/ffperf.mjs : headless snap Firefox (WebDriver BiDi, same set-up as tools/fftest.mjs) timing of the port inside the player page: every part over its
// whole frame range, rendered in order through window.mhcTime (web/main.js: render + RGBA conversion, no canvas upload); prints mean and worst ms/frame.
// performance.now() is coarsened by Firefox (about 1 ms), so the worst values are approximate. Snap Firefox cannot read /tmp: profile in ~/snap/firefox/common.
// FPS_=50: the page with ?fps=50. PLAY=n: instead of the timing, seek into every part, play n seconds and count the pictures that reach the canvas (real rate, music clock, muted).
import {spawn} from 'child_process';import fs from 'fs';import http from 'http';import path from 'path';import zlib from 'zlib';
const FPS_=process.env.FPS_, PLAY=process.env.PLAY, os=await import('os');
const root=new URL('../web',import.meta.url).pathname;
const srv=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end();return;}const m={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm'};r.writeHead(200,{'content-type':m[path.extname(p)]||'application/octet-stream'});r.end(q.method==='HEAD'?undefined:d);});}).listen(0);
const PORT=9800+Math.floor(Math.random()*100), prof=fs.mkdtempSync(process.env.HOME+'/snap/firefox/common/mhc-test-');
fs.writeFileSync(prof+'/user.js','user_pref("media.volume_scale", "0.0");\nuser_pref("media.autoplay.default", 0);\nuser_pref("media.autoplay.blocking_policy", 0);\n');   // muted
const ff=spawn('firefox',['--headless','--remote-debugging-port='+PORT,'--profile',prof,'--no-remote'],{stdio:['ignore','ignore','pipe']});
let ws=null;for(let i=0;i<60&&!ws;i++){await new Promise(r=>setTimeout(r,1000));try{const w=new WebSocket(`ws://127.0.0.1:${PORT}/session`);await new Promise((r,j)=>{w.onopen=r;w.onerror=j;});ws=w;}catch(e){}}
let id=0;const pend={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id])pend[d.id](d);else if(d.method==='log.entryAdded')console.log('LOG',d.params.level,(d.params.text||'').slice(0,200));};
const send=(method,params={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method,params}))});
await send('session.new',{capabilities:{}});await send('session.subscribe',{events:['log.entryAdded']});
const ctx=(await send('browsingContext.getTree',{})).result.contexts[0].context;
const ev=async e=>{const r=await send('script.evaluate',{expression:e,target:{context:ctx},awaitPromise:true});return r.result?.result?.value??r;};
await send('browsingContext.navigate',{context:ctx,url:`http://localhost:${srv.address().port}/index.html${FPS_?'?fps='+FPS_:''}`,wait:'complete'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<300&&!(await ev('window.portReady===true'));i++)await wait(500);
console.log('portReady',await ev('window.portReady===true'));
const R=JSON.parse(await ev('JSON.stringify(window.mhcParts())')), load=()=>os.loadavg()[0].toFixed(1);
if(PLAY){ const FPS=(JSON.parse(await ev('JSON.stringify(window.mhcShown())'))).fps; await ev('document.getElementById("pp").click()');
  for(const [i,[a,b]] of R.entries()){ const T=((a+b)/2/FPS).toFixed(1);
    await ev(`(()=>{const e=document.getElementById("seek");e.value=${T}*10;e.dispatchEvent(new Event("input"));})()`); await wait(1500);
    // counted in the page, so that the messages to the browser do not blur the time
    const r=JSON.parse(await ev(`new Promise(r=>{const a=mhcShown(),t0=performance.now();setTimeout(()=>{const b=mhcShown(),s=(performance.now()-t0)/1000;r(JSON.stringify([(b.drawn-a.drawn)/s,(b.picture-a.picture)/s]));},${PLAY*1000});})`));
    console.log(`part ${i+1} from ${T} s: ${r[0].toFixed(1)} pictures/s on the canvas, the picture number advances by ${r[1].toFixed(1)}/s; load ${load()}`); }
  console.log(await ev('window.clockSource()')); }
else for(const [i,[a,b]] of R.entries()){ const r=await ev(`JSON.stringify(window.mhcTime(${a},${b}))`); const [m,w]=JSON.parse(r); console.log(`part ${i+1} frames ${a}-${b}: ${m.toFixed(1)} ms/frame mean, ${w.toFixed(1)} worst; load ${load()}`); }
ff.kill();srv.close();fs.rmSync(prof,{recursive:true,force:true});process.exit(0);
