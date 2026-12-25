// node tools/ffperf.mjs : headless snap Firefox (WebDriver BiDi, same set-up as tools/fftest.mjs) timing of the port inside the player page: every part over its
// whole frame range, rendered in order through window.mhcTime (web/main.js: render + RGBA conversion, no canvas upload); prints mean and worst ms/frame.
// performance.now() is coarsened by Firefox (about 1 ms), so the worst values are approximate. Snap Firefox cannot read /tmp: profile in ~/snap/firefox/common.
import {spawn} from 'child_process';import fs from 'fs';import http from 'http';import path from 'path';import zlib from 'zlib';
const root=new URL('../web',import.meta.url).pathname;
const srv=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end();return;}const m={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm'};r.writeHead(200,{'content-type':m[path.extname(p)]||'application/octet-stream'});r.end(q.method==='HEAD'?undefined:d);});}).listen(0);
const PORT=9800+Math.floor(Math.random()*100), prof=fs.mkdtempSync(process.env.HOME+'/snap/firefox/common/mhc-test-');
fs.writeFileSync(prof+'/user.js','user_pref("media.volume_scale", "0.0");\n');   // muted
const ff=spawn('firefox',['--headless','--remote-debugging-port='+PORT,'--profile',prof,'--no-remote'],{stdio:['ignore','ignore','pipe']});
let ws=null;for(let i=0;i<60&&!ws;i++){await new Promise(r=>setTimeout(r,1000));try{const w=new WebSocket(`ws://127.0.0.1:${PORT}/session`);await new Promise((r,j)=>{w.onopen=r;w.onerror=j;});ws=w;}catch(e){}}
let id=0;const pend={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id])pend[d.id](d);else if(d.method==='log.entryAdded')console.log('LOG',d.params.level,(d.params.text||'').slice(0,200));};
const send=(method,params={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method,params}))});
await send('session.new',{capabilities:{}});await send('session.subscribe',{events:['log.entryAdded']});
const ctx=(await send('browsingContext.getTree',{})).result.contexts[0].context;
const ev=async e=>{const r=await send('script.evaluate',{expression:e,target:{context:ctx},awaitPromise:true});return r.result?.result?.value??r;};
await send('browsingContext.navigate',{context:ctx,url:`http://localhost:${srv.address().port}/index.html`,wait:'complete'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<300&&!(await ev('window.portReady===true'));i++)await wait(500);
console.log('portReady',await ev('window.portReady===true'));
const R=[[0,663],[664,1400],[1401,1880],[1881,2309],[2310,2824],[2825,3104],[3105,3704],[3705,3864],[3865,4144],[4145,4624],[4625,4784],[4785,5304],[5305,5624],[5625,6368]];
for(const [i,[a,b]] of R.entries()){ const r=await ev(`JSON.stringify(window.mhcTime(${a},${b}))`); const [m,w]=JSON.parse(r); console.log(`part ${i+1} frames ${a}-${b}: ${m.toFixed(1)} ms/frame mean, ${w.toFixed(1)} worst`); }
ff.kill();srv.close();fs.rmSync(prof,{recursive:true,force:true});process.exit(0);
