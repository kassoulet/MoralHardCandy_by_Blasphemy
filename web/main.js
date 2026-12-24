// main.js - player: music (libopenmpt via chiptune3), pause/seek on the music clock. Pictures computed live, never stored:
// the readable JS port of all 14 parts on the loop schedule (assets/parts.json; README: what is exact and what is not, 5,149/7,981 frames on it).
const $=id=>document.getElementById(id), cvs=$('c'), ctx=cvs.getContext('2d'), sk=$('seek');
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
let frames=[], imgs=[], dur=324.22, playing=false, tBase=0, wall0=0, cp=null, ac=null, buf=null, started=false, last=-1;
const now=()=>performance.now()/1000;
// Clock = the music. The worklet posts libopenmpt's position after each 128-sample block it renders; the sound heard now is
// that position + the AudioContext time elapsed since, minus that block and the output latency. Until the first position after
// Play/seek/unpause arrives (module load, buffering) the picture holds at tBase; with no audio at all for 1 s (e.g. headless) it
// falls back to the wall clock.
let anc=null, waitSince=0, wallMode=false, expect=false;
// reading outputLatency can freeze the page for good in Firefox, so it is not read there; the picture is then early by that (unmeasured) delay
const FIREFOX=/firefox/i.test(navigator.userAgent), lat=()=>128/ac.sampleRate+(!FIREFOX&&ac.outputLatency||ac.baseLatency||0);
function cur(){
  if(!playing) return tBase;
  if(anc) return Math.min(dur,Math.max(tBase,anc.pos+(ac.currentTime-anc.at)-lat()));
  if(!wallMode&&now()-waitSince>1){ wallMode=true; wall0=now(); }
  return wallMode?Math.min(dur,tBase+(now()-wall0)):tBase;
}
const rearm=()=>{ anc=null; waitSince=now(); wall0=now(); };
window.clockSource=()=>(anc?'music':wallMode?'wall':'waiting')+(ac?' ctx '+ac.state+' lat '+(lat()*1000).toFixed(1)+' ms, picture '+cur().toFixed(3)+' s, last rendered music pos '+(cp.getCurrentTime()||0).toFixed(3)+' s, order '+cp.order+' row '+cp.row+', libopenmpt duration '+cp.duration:'');   // for tools/fftest.mjs
let parts=[]; try{ const j=await (await fetch('assets/parts.json')).json(); parts=j.parts; dur=j.length; sk.max=Math.round(dur*10); }catch(e){}
// parts.json = the original's 14-part table at music times (loop schedule). rows.json = every music row as the original's MIDAS plays it
// (pattern loops included); parts in RESCHED run on it natively (their start time and handler rows from schedule.js), the others at k - shift.
import {partSchedule} from './schedule.js';
let ROWS=[]; try{ ROWS=(await (await fetch('assets/rows.json')).json()).rows; }catch(e){}
const sch=i=>partSchedule(ROWS,parts,i), RESCHED=new Set([1,2,4,7,8,9,10,12,13]);
const FT=0.04, ready=true;   // the original's frame grid: frame k at t = k*0.04 s
import {renderPart0,loadPart0,W as PW,H as PH} from './part0.js';
let shown=-1, A0=null, lastT=-1; const buf0=new Uint8ClampedArray(PW*PH*4), id0=new ImageData(buf0,PW,PH);
try{ A0=await loadPart0('assets/part0.bin'); }catch(e){ console.warn('part 1 port unavailable',e); }
// Part 2 (te2rb, 26.5-56 s) in JS: 0x36250 pass (te2rb.js + raster.js) + compositing (te2rbfx.js). Pure function of t, ~10 ms/frame.
let T2=null, S2=null, FX2=null, st2=null; const buf2=new Uint8ClampedArray(PW*PH*4), id2=new ImageData(buf2,PW,PH), surf2=new Uint32Array(PW*PH);
const infl=async u=>new Uint8Array(await new Response((await fetch(u)).body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
(async()=>{ try{ const [{Te2rb},fxm]=await Promise.all([import('./te2rb.js'),import('./te2rbfx.js')]);
  const [d,tex,fx]=await Promise.all([fetch('assets/te2rb.json').then(r=>r.json()),fetch('assets/te2rb_tex.bin').then(r=>r.arrayBuffer()),infl('assets/te2rb_fx.bin')]);
  T2=new Te2rb(d,new Uint8Array(tex)); FX2=fxm.parseFx(fx); fxm.useSchedule(sch(1)); S2=fxm; }catch(e){ console.warn('te2rb port unavailable, golden frames used',e); } })();
// Part 3 (frames 1401-1880, 56.04-75.2 s) in JS: part3.js (object state replayed from the part's first call, mesh deformed + flat faces + overlays), ~15-27 ms/frame.
let P3=null; const surf3=new Uint32Array(PW*PH), buf3=new Uint8ClampedArray(PW*PH*4), id3=new ImageData(buf3,PW,PH);
(async()=>{ try{ const m=await import('./part3.js'); const [d,fx]=await Promise.all([fetch('assets/part3.json').then(r=>r.json()),infl('assets/part3_fx.bin')]);
  P3=new m.Part3(d,m.parseFx(fx),sch(2)); }catch(e){ console.warn('part 3 port unavailable',e); } })();
function renderPart3(k){ P3.render(k,surf3); for(let i=0;i<surf3.length;i++){ const p=surf3[i]; buf3[4*i]=p>>>16&255; buf3[4*i+1]=p>>>8&255; buf3[4*i+2]=p&255; buf3[4*i+3]=255; } }
// Part 4 (frames 1881-2309, 75.24-92.32 s) in JS: part4.js (two tubes over y-files.png), stateless per frame.
let P4=null; const surf4=new Uint32Array(PW*PH), buf4=new Uint8ClampedArray(PW*PH*4), id4=new ImageData(buf4,PW,PH);
(async()=>{ try{ const m=await import('./part4.js'); const [d,bg]=await Promise.all([fetch('assets/part4.json').then(r=>r.json()),infl('assets/part4_bg.bin')]);
  P4=new m.Part4(d,bg); }catch(e){ console.warn('part 4 port unavailable',e); } })();
function renderPart4(k){ P4.render(k,surf4); for(let i=0;i<surf4.length;i++){ const p=surf4[i]; buf4[4*i]=p>>>16&255; buf4[4*i+1]=p>>>8&255; buf4[4*i+2]=p&255; buf4[4*i+3]=255; } }
// Part 5 (frames 2310-2824, 92.4-112.96 s) in JS: part5.js (deformed box pipe over havn2.png), stateless per frame (events replayed from the row list).
let P5=null; const surf5=new Uint32Array(PW*PH), buf5=new Uint8ClampedArray(PW*PH*4), id5=new ImageData(buf5,PW,PH);
(async()=>{ try{ const m=await import('./part5.js'); const [d,fx]=await Promise.all([fetch('assets/part5.json').then(r=>r.json()),infl('assets/part5_fx.bin')]);
  P5=new m.Part5(d,fx,sch(4)); }catch(e){ console.warn('part 5 port unavailable',e); } })();
function renderPart5(k){ P5.render(k,surf5); for(let i=0;i<surf5.length;i++){ const p=surf5[i]; buf5[4*i]=p>>>16&255; buf5[4*i+1]=p>>>8&255; buf5[4*i+2]=p&255; buf5[4*i+3]=255; } }
// Part 6 (frames 2825-3104, 113.0-124.16 s) in JS: part6.js (flares, curve, tile grid over handfun2.png), stateless per frame (grid replayed from the row list).
let P6=null; const surf6=new Uint32Array(PW*PH), buf6=new Uint8ClampedArray(PW*PH*4), id6=new ImageData(buf6,PW,PH);
(async()=>{ try{ const m=await import('./part6.js'); const [d,fx]=await Promise.all([fetch('assets/part6.json').then(r=>r.json()),infl('assets/part6_fx.bin')]);
  P6=new m.Part6(d,fx); }catch(e){ console.warn('part 6 port unavailable',e); } })();
function renderPart6(k){ P6.render(k,surf6); for(let i=0;i<surf6.length;i++){ const p=surf6[i]; buf6[4*i]=p>>>16&255; buf6[4*i+1]=p>>>8&255; buf6[4*i+2]=p&255; buf6[4*i+3]=255; } }
// Part 7 (frames 3105-3704, 124.2-148.2 s) in JS: part7.js (the 3D room of 37 meshes from lysobj.3ds: flat additive faces, crease lines, sprites), stateless per frame.
let P7=null; const surf7=new Uint32Array(PW*PH), buf7=new Uint8ClampedArray(PW*PH*4), id7=new ImageData(buf7,PW,PH);
(async()=>{ try{ const m=await import('./part7.js'); const [d,fx]=await Promise.all([fetch('assets/part7.json').then(r=>r.json()),infl('assets/part7_bg.bin')]);
  P7=new m.Part7(d,fx); }catch(e){ console.warn('part 7 port unavailable',e); } })();
function renderPart7(k){ P7.render(k,surf7); for(let i=0;i<surf7.length;i++){ const p=surf7[i]; buf7[4*i]=p>>>16&255; buf7[4*i+1]=p>>>8&255; buf7[4*i+2]=p&255; buf7[4*i+3]=255; } }
// Part 8 (frames 3705-3864, 148.2-154.56 s) in JS: part8.js (two pulsing geospheres of flares.3ds over kage, manboy, patt and caption sprites), stateless per frame.
let P8=null; const surf8=new Uint32Array(PW*PH), buf8=new Uint8ClampedArray(PW*PH*4), id8=new ImageData(buf8,PW,PH);
(async()=>{ try{ const m=await import('./part8.js'); const [d,fx]=await Promise.all([fetch('assets/part8.json').then(r=>r.json()),infl('assets/part8_fx.bin')]);
  P8=new m.Part8(d,fx,sch(7)); }catch(e){ console.warn('part 8 port unavailable',e); } })();
function renderPart8(k){ P8.render(k,surf8); for(let i=0;i<surf8.length;i++){ const p=surf8[i]; buf8[4*i]=p>>>16&255; buf8[4*i+1]=p>>>8&255; buf8[4*i+2]=p&255; buf8[4*i+3]=255; } }
// Part 9 (frames 3865-4144, 154.6-165.76 s) in JS: part9.js (spiff1.3ds geosphere morphing to a sphere, kicked camera; 4xbold.3ds from 162.54 s), stateless per frame.
let P9=null; const surf9=new Uint32Array(PW*PH), buf9=new Uint8ClampedArray(PW*PH*4), id9=new ImageData(buf9,PW,PH);
(async()=>{ try{ const m=await import('./part9.js'); const [d,fx]=await Promise.all([fetch('assets/part9.json').then(r=>r.json()),infl('assets/part9_fx.bin')]);
  P9=new m.Part9(d,fx,sch(8)); }catch(e){ console.warn('part 9 port unavailable',e); } })();
function renderPart9(k){ P9.render(k,surf9); for(let i=0;i<surf9.length;i++){ const p=surf9[i]; buf9[4*i]=p>>>16&255; buf9[4*i+1]=p>>>8&255; buf9[4*i+2]=p&255; buf9[4*i+3]=255; } }
// Part 10 (frames 4145-4624, 165.8-184.96 s) in JS: part10.js (volum.3ds tunnel through an S-buffer, sbuffer.js; light volumes; scroll sprite and flash), stateless per frame.
let P10=null; const surf10=new Uint32Array(PW*PH), buf10=new Uint8ClampedArray(PW*PH*4), id10=new ImageData(buf10,PW,PH);
(async()=>{ try{ const m=await import('./part10.js'); const [d,fx,tl,tb,ck,sp]=await Promise.all([fetch('assets/part10.json').then(r=>r.json()),infl('assets/part10_fx.bin'),fetch('assets/part10_tex.json').then(r=>r.json()),infl('assets/part10_tex.bin'),infl('assets/part10_cirkel.bin'),fetch('assets/part10_sprites.json').then(r=>r.json())]);
  const tb4=new Uint32Array(tb.byteOffset%4?tb.slice().buffer:tb.buffer,tb.byteOffset%4?0:tb.byteOffset,tb.length>>2);
  P10=new m.Part10(d,fx,{list:tl,bin:tb4},sch(9),ck,sp); }catch(e){ console.warn('part 10 port unavailable',e); } })();
function renderPart10(k){ P10.render(k,surf10); for(let i=0;i<surf10.length;i++){ const p=surf10[i]; buf10[4*i]=p>>>16&255; buf10[4*i+1]=p>>>8&255; buf10[4*i+2]=p&255; buf10[4*i+3]=255; } }
// Part 11 (frames 4625-4784, 185.0-191.36 s) in JS: part11.js (cigar.3ds faces + AA wire edges, a flare per vertex, flash, sprites), stateless per frame.
let P11=null; const surf11=new Uint32Array(PW*PH), buf11=new Uint8ClampedArray(PW*PH*4), id11=new ImageData(buf11,PW,PH);
(async()=>{ try{ const m=await import('./part11.js'); const [d,fx,blue]=await Promise.all([fetch('assets/part11.json').then(r=>r.json()),infl('assets/part11_fx.bin'),fetch('assets/part11_bluedot.json').then(r=>r.json())]);
  P11=new m.Part11(d,fx,sch(10),blue); }catch(e){ console.warn('part 11 port unavailable',e); } })();
function renderPart11(k){ P11.render(k,surf11); for(let i=0;i<surf11.length;i++){ const p=surf11[i]; buf11[4*i]=p>>>16&255; buf11[4*i+1]=p>>>8&255; buf11[4*i+2]=p&255; buf11[4*i+3]=255; } }
// Part 12 (frames 4785-5304, 191.4-212.16 s) in JS: part12.js (glowsph.3ds sphere + wobbling textured fins, strip, greetings text, sprite), stateless per frame.
let P12=null; const surf12=new Uint32Array(PW*PH), buf12=new Uint8ClampedArray(PW*PH*4), id12=new ImageData(buf12,PW,PH);
(async()=>{ try{ const m=await import('./part12.js'); const [d,fx]=await Promise.all([fetch('assets/part12.json').then(r=>r.json()),infl('assets/part12_fx.bin')]);
  P12=new m.Part12(d,fx); }catch(e){ console.warn('part 12 port unavailable',e); } })();
function renderPart12(k){ P12.render(k,surf12); for(let i=0;i<surf12.length;i++){ const p=surf12[i]; buf12[4*i]=p>>>16&255; buf12[4*i+1]=p>>>8&255; buf12[4*i+2]=p&255; buf12[4*i+3]=255; } }
// Part 13 (frames 5305-5624, 212.2-224.96 s) in JS: part13.js (flare sphere at half resolution with zoom feedback, ring curves, snowflakes, flash);
// the snowflakes are replayed from the part start each frame (rand), everything else is a function of the frame.
let P13=null; const surf13=new Uint32Array(PW*PH), buf13=new Uint8ClampedArray(PW*PH*4), id13=new ImageData(buf13,PW,PH);
(async()=>{ try{ const m=await import('./part13.js'); const [d,fx]=await Promise.all([fetch('assets/part13.json').then(r=>r.json()),infl('assets/part13_fx.bin')]);
  P13=new m.Part13(d,fx,sch(12)); }catch(e){ console.warn('part 13 port unavailable',e); } })();
// Part 14 (frames 5625-6368, 225.0-254.72 s) in JS: part14.js (scrollbg, checker columns, bent boxphere.3ds, logo, fade), stateless per frame.
let P14=null; const surf14=new Uint32Array(PW*PH), buf14=new Uint8ClampedArray(PW*PH*4), id14=new ImageData(buf14,PW,PH);
(async()=>{ try{ const m=await import('./part14.js'); const [d,fx]=await Promise.all([fetch('assets/part14.json').then(r=>r.json()),infl('assets/part14_fx.bin')]);
  P14=new m.Part14(d,fx,sch(13)); }catch(e){ console.warn('part 14 port unavailable',e); } })();
function renderPart14(k){ P14.render(k,surf14); for(let i=0;i<surf14.length;i++){ const p=surf14[i]; buf14[4*i]=p>>>16&255; buf14[4*i+1]=p>>>8&255; buf14[4*i+2]=p&255; buf14[4*i+3]=255; } }
function renderPart13(k){ P13.render(k,surf13); for(let i=0;i<surf13.length;i++){ const p=surf13[i]; buf13[4*i]=p>>>16&255; buf13[4*i+1]=p>>>8&255; buf13[4*i+2]=p&255; buf13[4*i+3]=255; } }
let lastK2=-1, rcmsg='';
// part 2 on the frame grid: the target is never cleared by the original (stale pixels in rare dome cracks), so frame k is drawn over frame k-1;
// after a seek one warm-up frame is drawn first (frames 664-1400 all exact that way, tools/portvsrc.mjs COLD=1)
function renderTe2rb(k){
  if(k!==lastK2+1){ surf2.fill(0); const tp=(k-1)*FT; T2.render(tp,surf2); S2.compose(surf2,tp,FX2,S2.state(tp,0)); }
  lastK2=k; const t=k*FT; T2.render(t,surf2); S2.compose(surf2,t,FX2,S2.state(t,0));
  for(let i=0;i<surf2.length;i++){ const p=surf2[i]; buf2[4*i]=p>>>16&255; buf2[4*i+1]=p>>>8&255; buf2[4*i+2]=p&255; buf2[4*i+3]=255; } }
// timing hook for tools/ffperf.mjs: ms per frame of the port (render + RGBA conversion, no canvas upload) over frames k0..k1 of one part
const PARTS=[[0,663,k=>renderPart0(buf0,k*FT,A0)],[664,1400,renderTe2rb],[1401,1880,renderPart3],[1881,2309,renderPart4],[2310,2824,renderPart5],[2825,3104,renderPart6],
  [3105,3704,renderPart7],[3705,3864,renderPart8],[3865,4144,renderPart9],[4145,4624,renderPart10],[4625,4784,renderPart11],[4785,5304,renderPart12],[5305,5624,renderPart13],[5625,6368,renderPart14]];
window.mhcTime=(k0,k1)=>{ const fn=PARTS.find(([a,b])=>k0>=a&&k1<=b)[2], t0=performance.now(); let worst=0;
  for(let k=k0;k<=k1;k++){ const a=performance.now(); fn(k); worst=Math.max(worst,performance.now()-a); } shown=-1; return [(performance.now()-t0)/(k1-k0+1),worst]; };
function draw(){
  const t=cur(), k=Math.floor(t/FT+1e-9), p=parts.find(p=>t>=p.t0&&t<p.t1)||parts[parts.length-1];
  const show=(id,key)=>{ if(shown!==key){ ctx.fillStyle='#000'; ctx.fillRect(0,0,512,384); ctx.putImageData(id,0,64); shown=key; } };
  rcmsg=''; if(!window.portReady&&A0&&T2&&P3&&P4&&P5&&P6&&P7&&P8&&P9&&P10&&P11&&P12&&P13&&P14) window.portReady=true;   // all parts loaded (tools/fftest.mjs waits for it)
  // part table on the loop schedule (parts.json): part p shows frames p.K0..p.K1; its port is written on the loop-free frame numbers, k - p.shift.
  // After the last part (319.22 s) the demo has exited: its last frame is held while the XM plays on to 324.22 s.
  const LOADED=[A0,T2,P3,P4,P5,P6,P7,P8,P9,P10,P11,P12,P13,P14], q=parts.find(q=>k>=q.K0&&k<=q.K1), end=parts[parts.length-1];
  const pp=q||(end&&k>end.K1?end:null), key=q?-1-k:-1-(end?end.K1:0), img=[id0,id2,id3,id4,id5,id6,id7,id8,id9,id10,id11,id12,id13,id14];
  if(pp&&LOADED[pp.i]){ if(shown!==key){ PARTS[pp.i][2](-1-key-(RESCHED.has(pp.i)?0:pp.shift)); show(img[pp.i],key); } if(!q) rcmsg=' - end of the demo (last frame held)'; }
  else if(shown!==-2){ ctx.fillStyle='#000'; ctx.fillRect(0,0,512,384); shown=-2; rcmsg=' - loading...'; }
  $('msg').textContent=(p?'part '+(p.i+1)+'/'+parts.length+'  '+(partfiles[p.i]||[]).join(' '):'')+rcmsg;
  $('tm').textContent=fmt(t)+' / '+fmt(dur); if(!sk.matches(':active')) sk.value=Math.round(t*10);
  requestAnimationFrame(draw);
}
let partfiles=[]; try{ partfiles=(await (await fetch('assets/partfiles.json')).json()).map(o=>o.files); }catch(e){}
async function start(){
  if(started) return; started=true; $('msg').textContent='';
  const {ChiptuneJsPlayer}=await import('./vendor/chiptune3.js');
  ac=new AudioContext(); cp=new ChiptuneJsPlayer({context:ac,repeatCount:0,interpolationFilter:8});cp.gain.connect(ac.destination);
  await new Promise(r=>cp.onInitialized(r));
  cp.onProgress(d=>{ if(!playing) return; if(expect){ if(Math.abs(d.pos-tBase)>2) return; expect=false; } anc={pos:d.pos,at:ac.currentTime}; });
  buf=await (await fetch('assets/7kingsi2.xm')).arrayBuffer(); const t0=tBase; cp.play(buf); if(t0>0) cp.setPos(t0); playing=true; tBase=t0; expect=t0>0; rearm();   // a seek before the first Play is kept $('pp').textContent='Pause';
}
function seek(t){ t=Math.max(0,Math.min(dur-0.01,t)); tBase=t; expect=true; rearm(); cp&&cp.setPos(t); shown=-1; }
async function toggle(){
  if(!started) return ready&&start();
  if(playing){ tBase=cur(); cp.pause(); playing=false; anc=null; $('pp').textContent='Play'; }
  else { rearm(); cp.unpause(); playing=true; ac.resume(); $('pp').textContent='Pause'; }
}
$('pp').onclick=toggle; $('b5').onclick=()=>seek(cur()-5); $('f5').onclick=()=>seek(cur()+5);
sk.oninput=()=>seek(sk.value/10);
$('fs').onclick=()=>$('stage').requestFullscreen&&$('stage').requestFullscreen();
addEventListener('keydown',e=>{ if(e.target.tagName==='BUTTON'&&e.key===' ') return;
  if(e.key==='p'||e.key===' '){ e.preventDefault(); toggle(); }
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ e.preventDefault(); seek(cur()+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:5)); }
  else if(e.key==='Home') seek(0); else if(e.key==='f') $('fs').click(); });
requestAnimationFrame(draw);
window.demoReady=true;
// Integer scale of 512x384 in device px (no resampling) once it fits; otherwise fit the window.
function fit(){const d=devicePixelRatio||1,st=document.getElementById('stage'),fs=!!document.fullscreenElement,aw=fs?innerWidth:innerWidth-26,ah=fs?innerHeight:innerHeight-172,f=Math.min(aw,ah*4/3)*d,k=Math.floor(f/512);if(k<1){st.style.width=st.style.height='';return;}st.style.width=(512*k/d)+'px';st.style.height=(384*k/d)+'px';}
addEventListener('resize',fit);document.addEventListener('fullscreenchange',fit);fit();
