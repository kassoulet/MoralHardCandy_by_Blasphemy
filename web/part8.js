// Part 8 (part object 7, vtable 0x106c24; frames 3705-3864, t = 148.14..154.54 s): flares.3ds meshes pulsing over kage.jpg, with
// manboy/walking/patt/magnet sprites. Frame function 0x21910, event handler 0x21c20 (rows 0x1d20 toggles the "walking" caption, 0x1d30 hides it).
// Work in progress: only the per-vertex pulse 0x21270 is ported and checked so far (see re/NOTES.md session 23).
import {sin as xsin} from './libm.mjs';
const f=Math.fround;
export const START=148.14, FIRST_FRAME=3705, LAST_FRAME=3864;

// 0x21270: each vertex of the rest shape (x, y, z) is scaled by k = 0.6 + 0.6*max(0, A*B*C*D), with t = float32(dT*1.67) and
//   A = sin(y*0.4612 - t*0.412), B = sin(x*0.4312 + t*0.521), C = sin(z*0.3612 + t*0.492), D = sin((z+x)*0.2612 - t*0.312)
// (x87 at 53 bits: every step is a double operation; the product is formed as ((B*A)*C)*D); the result is stored as float32.
export function pulse(rest,t,out=new Float32Array(rest.length)){
  for(let i=0;i<rest.length;i+=3){
    const x=rest[i], y=rest[i+1], z=rest[i+2];
    const A=xsin(y*0.4612-t*0.412), B=xsin(x*0.4312+t*0.521), C=xsin(z*0.3612+t*0.492), D=xsin((z+x)*0.2612-t*0.312);
    const p=((B*A)*C)*D, k=0.6+(p>0?p:0)*0.6;
    out[i]=f(k*x); out[i+1]=f(k*y); out[i+2]=f(k*z);
  }
  return out;
}
