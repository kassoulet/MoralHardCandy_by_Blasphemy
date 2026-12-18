// Part 10 (part object 9, vtable 0x106d94: init 0x278b0, render 0x27cf0, event 0x284b0; frames 4145.., t >= 165.74 s): volum.3ds, a camera flight
// through a textured tunnel with glowing pipes. IN PROGRESS (not in the player): camera and per-mesh matrices only.
// Render 0x27cf0: dT = t - start, fr = float(dT*35); 0x36480 keyframes; 0x36810 view of camera03 (chosen by the init); light (0, 0, 1) through
//   0x3b090/0x3b170/0x315f0 of the view; then two 0x36250 passes into a 512x256 render context of class 0x3c0a0 (object +0x48), not the
//   usual 3D context: pass 1 with every mesh but Loft05 (0x35fd0/0x31fe0 mesh flag +0x10, context byte +0x428 = 1), pass 2 Loft05 alone
//   (+0x428 = 0); then a 256-entry gradient palette (0x43770/0x43880) into the context (+0x24), +0x424 = 4.0, 0x3d520 with span fn 0x71020
//   and 0x3e6f0 onto the surface; then 2D sprites (cirkel*, babs2b/sugarlov/belien, flotnavn captions) driven by the event flags.
import {hermite,viewMatrix,localVertices,mm} from './te2rb.js';
import {nodeMatrix} from './part7.js';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
export const START=165.74, FIRST_FRAME=4145, LAST_FRAME=4623;   // parts.json: 165.74..184.94 s; a hook saw 0x27cf0 called on every frame 4145-4623
// projection of the 3D pass: diag(2/a, 2/b) with (a, b) = (1.8181818, 0.9090909), the two floats the init passes to 0x36160 (scene +0x24/+0x28), read in 0x36250
export const PROJ=(()=>{const m=new Float32Array(16);m[0]=f(2/f(1.8181818));m[5]=f(2/f(0.9090909));m[10]=m[15]=1;return m;})();
export class Part10{
  constructor(d){
    this.cam=d.cam;
    this.meshes=d.meshes.map(M=>({name:M.name,local:localVertices(new Float32Array(b64(M.v)),M.m.map(f)),f:new Uint16Array(b64(M.f)),
      node:nodeMatrix(M.rot.map(f),M.pos.map(f),M.scl.map(f))}));   // one key per track in volum.3ds: static node matrices
  }
  // 0x36810: the te2rb camera code on Camera03 (hermite on position, target and roll keys; the roll track has 3 keys)
  view(k){ const fr=f((k*0.04-START)*35), c=this.cam; return viewMatrix(hermite(c.pos,fr,3),hermite(c.tgt,fr,3),hermite(c.roll,fr,1)[0]); }
  // per mesh: node * (view * projection), the matrix 0x31690 transforms its local vertices with
  matrices(k){ const Vp=mm(this.view(k),PROJ); return this.meshes.map(m=>mm(m.node,Vp)); }
}
