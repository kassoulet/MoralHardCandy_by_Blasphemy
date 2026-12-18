#!/usr/bin/env python3
"""p7_export.py OUT.json - part 7 (lysobj.3ds) scene data for web/part7.js: position/target keys of Camera01/02/03 (frame, value in engine axes (x,z,y),
tangents from re/x87tang.py, as for parts 2 and 4) and each camera's roll (its 3DS roll track has one key)."""
import sys,os,json,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
import m3ds,x87tang
f=np.float32
o,tr=m3ds.load(H+'/golden/dat/lysobj.3ds')
out={}
for c in ('Camera01','Camera02','Camera03'):
    cam={}
    for name,key in (('pos',(45059,c,45088)),('tgt',(45060,c,45088))):
        s=sorted(tr[key]); fr=np.array([a for a,_ in s],float); P=np.array([b for _,b in s],f)[:,[0,2,1]]
        ti,to=x87tang.tangents(fr,P)
        cam[name]=[dict(f=float(fr[i]),v=[float(x) for x in P[i]],ti=[float(x) for x in ti[i,:3]],to=[float(x) for x in to[i,:3]]) for i in range(len(fr))]
    roll=sorted(tr[(45059,c,45092)]); assert len(roll)==1; cam['roll']=float(roll[0][1][0])
    out[c]=cam
json.dump(dict(cams=out),open(sys.argv[1],'w'),separators=(',',':'))
