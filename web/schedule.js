// schedule.js - the music schedule a part runs on. The original switches parts and drives their event handlers with MIDAS music
// positions (order<<8|row) stamped with the PIT clock in ms; a part's start time and every event time are ms * 0.001 (0x1d88b, 0x1d8bd).
// rows = [[order,row,time],...] (assets/rows.json = re/xmtime.py --loops: the XM with its pattern loops, as the original's MIDAS plays it);
// part = an entry of assets/parts.json (start_pos, K0, K1). Returns {start, first, last, rows: [[position, time], ...]}: the rows the part's
// handler receives (from its start position up to the next part's, replayed rows included, in playing order).
export function partSchedule(rows, parts, i){
  const p=parts[i], next=parts[i+1], lo=parseInt(p.start_pos), hi=next?parseInt(next.start_pos):0x3200, ms=t=>Math.trunc(t*1000)*0.001;
  const ev=[]; let seen=false;
  for(const [o,r,t] of rows){ const pos=o<<8|r; if(pos>=lo) seen=true; if(!seen) continue; if(pos>=hi) break; ev.push([pos,ms(t)]); }
  return {start:ev[0][1], first:p.K0, last:p.K1, rows:ev};
}
