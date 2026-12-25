// grid.js - the picture grid: picture k is drawn at t = k*FT seconds. The original has no fixed rate (it draws once per screen refresh and moves by the clock);
// the player shows 50 pictures a second. Every part takes its state from k*FT, so nothing else depends on the rate.
export const FPS=50;
export let FT=1/FPS;
// For the node tools only: compare the port with the original's recompile at another rate (25 and 60 were checked too, README).
export function setRate(fps){ FT=1/fps; }
