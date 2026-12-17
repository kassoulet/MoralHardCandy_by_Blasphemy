#!/usr/bin/env python3
"""p4_export.py OUT.json - part 4 (ringe.3ds) scene data for web/part4.js: Camera01 position/target keys (frame, value in engine axes (x,z,y),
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
json.dump(dict(cam=cam),open(sys.argv[1],'w'),separators=(',',':'))
