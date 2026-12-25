// schedule.js - the music schedule a part runs on. The original switches parts and drives their event handlers with MIDAS music
// positions (order<<8|row) stamped with the PIT clock in ms; a part's start time and every event time are ms * 0.001 (0x1d88b, 0x1d8bd).
// rows = [[order,row,time],...] (assets/rows.json = re/xmtime.py --loops: the XM with its pattern loops, as the original's MIDAS plays it);
// part = an entry of assets/parts.json (start_pos, K0, K1). Returns {start, first, last, rows: [[position, time, played], ...]}: the rows the part's
// handler receives (from its start position up to the next part's, replayed rows included, in playing order).
// Has the music reached this row at time t? "played" is the row's own time; "time", the one the handlers calculate with, went through whole milliseconds and can be
// an ulp later, which matters when a picture falls exactly on a row (60 pictures a second). Rows without "played" (the loop-free tables) are tested by their time.
export const reached=(row,t)=>(row.length>2?row[2]:row[1])<=t;
export function partSchedule(rows, parts, i){
  const p=parts[i], next=parts[i+1], lo=parseInt(p.start_pos), hi=next?parseInt(next.start_pos):0x3200, ms=t=>Math.trunc(t*1000)*0.001;
  const ev=[]; let seen=false;
  for(const [o,r,t] of rows){ const pos=o<<8|r; if(pos>=lo) seen=true; if(!seen) continue; if(pos>=hi) break; ev.push([pos,ms(t),t]); }
  return {start:ev[0][1], first:p.K0, last:p.K1, rows:ev};
}
// The part table at another picture rate (picture k is drawn at t = k*FT). The original sees the row that ends a part at the first picture at or after that row's
// time and still draws the old part there, so the next part starts one picture later; the last part ends (the demo exits) before the first picture at or after
// position 0x3200. At FT = 0.04 this gives the K0 and K1 of assets/parts.json.
export function partFrames(rows, parts, FT){
  const firstAt=pos=>{ const T=rows.find(([o,r])=>(o<<8|r)>=pos)[2]; let k=Math.max(0,Math.floor(T/FT)-1); while(k*FT<T) k++; return k; };
  const K0=parts.map((p,i)=>i?firstAt(parseInt(p.start_pos))+1:0);
  return parts.map((p,i)=>({...p, K0:K0[i], K1:(i+1<parts.length?K0[i+1]:firstAt(0x3200))-1}));
}
