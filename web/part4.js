// Part 4 (frames 1881-2308, 75.24-92.32 s): ringe.3ds, two tubes drawn as flat polygons over y-files.png.
// Port of the part's frame function 0x1e120 (x87 at 53 bits, CW 0x127f; floats rounded at the original's stores):
//   fr = float((t - start)*25); 0x43590 copies the background; 0x36480 keyframes (one key per track: Tube02 world = scale 0.6456 then its node
//   position, Tube01 world = identity); 0x36810 view = the te2rb camera code (hermite 0x379d0 on the Camera01 keys, roll 0); light vector = third column of
//   normCols(view) (0x3b090, 0x3b170, 0x315f0); 0x347e0 light index of Tube02 per frame; 0x36250 pass: faces culled/clipped/projected/depth-sorted
//   (te2rb.js face code), Tube02 with span 0x83301 (saturated add of its colour table), Tube01 with span 0x83417 (halve dst, add halved colour;
//   its table is all 0, so its light index does not matter).
import {hermite,viewMatrix,mm,xform,faceOf,localVertices} from './te2rb.js';
import {normals,lightIdx} from './part3.js';
import {flatPoly,addSpan,gradient} from './raster.js';
const f=Math.fround;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
export const START=75.2, FIRST_FRAME=1881, LAST_FRAME=2308;
const mid=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;};
function normCols(M){const S=mid(); for(let j=0;j<3;j++) S[5*j]=f(1/Math.sqrt((M[4+j]*M[4+j]+M[j]*M[j])+M[8+j]*M[8+j])); return mm(M,S);}
// node matrix of both tubes (one key: scale 0.6456044, no rotation, position in engine axes)
const WORLD=(()=>{const m=mid();m[0]=m[5]=m[10]=f(0.6456044316291809);m[12]=f(-2.6792409420013428);m[13]=f(-0.8621225357055664);m[14]=f(-1.0386888980865479);return m;})();
const PROJ=(()=>{const m=mid();m[0]=f(0.6);m[5]=f(1.2);return m;})();   // 0x36250 projection scale of this part's 3D context
// 0x83417: dst = paddusb((dst >> 1) & 0x7f7f7f7f, (colour >> 1) & 0x7f7f7f7f) (MMX: no carry between bytes, so a plain add per byte)
export const halveAddSpan = colour => { const c=colour>>>1&0x7f7f7f7f; return (buf,i,n)=>{ for(const e=i+n;i<e;i++) buf[i]=((buf[i]>>>1&0x7f7f7f7f)+c)>>>0; }; };
// Tube02's colour table by light index, built by the init (0x1de9f..0x1df7e) with the gradient routine 0x43880: black, black -> (255, 160, 0) over 128..227,
// -> (255, 220, 10) over 228..255; equal to the table read from memory before (256/256 entries, Session 31)
const TAB02=(()=>{ const p=new Uint32Array(256), c1=[255,160,0]; gradient(p,[0,0,0],[0,0,0],0,256); gradient(p,[0,0,0],c1,128,100); gradient(p,c1,[255,220,10],228,28); return p; })();
export class Part4{
  constructor(d,bg){
    this.cam=d.cam; this.depthK=f(4.096); this.bg=bg;   // depth scale 4096/1000 (bucket order of the original's items matches only with it); bg: RGB 515x258
    const mesh=m=>({v:localVertices(new Float32Array(b64(m.v3)),m.m.map(f)),f:new Uint16Array(b64(m.f))});   // engine vertices from the 3DS ones (load-time route)
    this.t02=mesh(d.tube02); this.t01=mesh(d.tube01); this.n02=normals(this.t02.v,this.t02.f);
    this.tab02=TAB02;
  }
  render(k,surf){
    const t=k*0.04,W=512,H=256,BW=515,bg=this.bg;
    // 0x43590: the image's top-left 512x256
    surf.fill(0); for(let y=1;y<H-1;y++) for(let x=1;x<W-1;x++){ const j=(y*BW+x)*3; surf[y*W+x]=(bg[j]<<16|bg[j+1]<<8|bg[j+2])>>>0; }
    const S={buf:surf,w:W,h:H,pitch:W}, half=halveAddSpan(0);
    for(const e of this.items(t)) flatPoly(S,e.vs.map(v=>({x:v.sx,y:v.sy})),e.kind?half:addSpan(this.tab02[e.li]));
    for(let x=0;x<W;x++)surf[x]=surf[(H-1)*W+x]=0; for(let y=0;y<H;y++)surf[y*W]=surf[y*W+W-1]=0;   // 0x1d400 clears the 1-px border after the render (as in part 3)
    return surf;
  }
  frame(t){ return f((t-START)*25); }
  view(t){ const fr=this.frame(t); return viewMatrix(hermite(this.cam.pos,fr,3),hermite(this.cam.tgt,fr,3),0); }
  items(t){
    const V=this.view(t),Vp=mm(V,PROJ),N=normCols(V),L=[N[2],N[6],N[10]],li=lightIdx(this.n02,L),q=[];
    for(const [o,kind,M] of [[this.t02,0,mm(WORLD,Vp)],[this.t01,1,Vp]]){
      const C=xform(o.v,M);
      for(let k=0;k<o.f.length/3;k++){
        const P=[0,1,2].map(i=>{const a=o.f[3*k+i];return {c:[C[3*a],C[3*a+1],C[3*a+2]],uv:null,fl:0};});
        const r=faceOf(P,false,0,this.depthK); if(r&&r.idx>=0&&r.idx<4096)q.push({idx:r.idx,n:q.length,kind,li:kind?0:li[k],vs:r.vs});
      }
    }
    q.sort((a,b)=>a.idx-b.idx||b.n-a.n);
    return q;
  }
}
