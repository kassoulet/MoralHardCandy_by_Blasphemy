#!/usr/bin/env python3
"""p4_export.py OUT.json XFORM_DUMP.json ITEMS_DUMP.json - part 4 (ringe.3ds) scene data for web/part4.js: Camera01 position/target keys (frame, value in engine axes (x,z,y),
in/out tangents derived by x87tang from the 3DS keys: identical to the engine's key structs at frame 1881, 84 + 66 components). Roll: one key, 0."""
import sys,os,json,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import m3ds,x87tang
f=np.float32
o,tr=m3ds.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'golden/dat/ringe.3ds'))
cam={}
for name,key in (('pos',(45059,'Camera01',45088)),('tgt',(45060,'Camera01',45088))):
    s=sorted(tr[key]); fr=np.array([a for a,_ in s],float); P=np.array([b for _,b in s],f)[:,[0,2,1]]
    ti,to=x87tang.tangents(fr,P)
    cam[name]=[dict(f=float(fr[i]),v=[float(x) for x in P[i]],ti=[float(x) for x in ti[i,:3]],to=[float(x) for x in to[i,:3]]) for i in range(len(fr))]
import base64
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
# engine-space vertices: Tube01 = (V - t) in engine axes (x,z,y) (exact, XFORM is identity + translation 0.001);
# Tube02 (XFORM scale 0.6456 + translation): the engine inverts its XFORM matrix by a route not traced yet ((V-t)*float(1/s) is off on 105 of 2304
# components), so its vertices are taken from the original's memory: the inputs of 0x31690 for that mesh at frame 1881 (tools/rchook.mjs, re/NOTES.md s.18)
def eng01():
    V=o['Tube01']['v'][:,[0,2,1]].astype(np.float64); t=np.array(o['Tube01']['m'][3],np.float64)[[0,2,1]]; return (V-t).astype(f)
J=json.load(open(sys.argv[2]))['1881']
V02=np.array([e[2] for e in J if e[0]==0x44553b0],f); assert V02.shape==(768,3)
mesh=lambda V,n: dict(v=b64(V),f=b64(o[n]['f'].astype(np.uint16)))
import zlib
from PIL import Image
im=np.array(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'golden/dat/y-files.png')).convert('RGB'),np.uint8)   # 515x258
open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])),'part4_bg.bin'),'wb').write(zlib.compress(im.tobytes(),9))
# colour table of Tube02's material (256 x 0xRRGGBB by light index), read from the original's memory at frame 1881 (material +0xc;
# builder not traced). Tube01's table is all 0.
TB=json.load(open(sys.argv[3]))['tables']; tab02=np.array(TB[str(0x4450778)],np.uint32); assert not any(TB[str(0x4450b88)])
json.dump(dict(cam=cam,tab02=b64(tab02),tube02=mesh(V02,'Tube02'),tube01=mesh(eng01(),'Tube01')),open(sys.argv[1],'w'),separators=(',',':'))
