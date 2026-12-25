// grid.js - the picture grid: picture k is drawn at t = k*FT seconds. The original has no fixed rate (it draws once per screen refresh and moves by the clock);
// the player shows 25 pictures a second by default and 50 or 60 with ?fps=50, ?fps=60. Every part takes its state from k*FT, so nothing else depends on the rate.
// RATES = the rates checked against the original's recompile (README); any other request gives the default.
export const RATES=[25,50,60];
export let FT=1/25;
export function setRate(fps){ if(!RATES.includes(fps)) fps=RATES[0]; FT=1/fps; return fps; }
