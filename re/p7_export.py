#!/usr/bin/env python3
"""p7_export.py OUT.json - part 7 (lysobj.3ds) scene data for web/part7.js: position/target keys of Camera01/02/03 (frame, value in engine axes (x,z,y),
tangents from re/x87tang.py, as for parts 2 and 4) and each camera's roll (its 3DS roll track has one key);
meshes: raw 3DS vertices, 0x4160 matrix, faces (web/part7.js derives the engine's local vertices from them)."""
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
import base64
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
# meshes: raw 3DS vertices (float32), the 0x4160 mesh matrix (4 rows x 3, float32), faces and face flags, in file order
meshes=[dict(name=n,v=b64(v['v'].astype(f)),m=[float(x) for x in np.asarray(v['m'],f).ravel()],f=b64(v['f'].astype(np.uint16)),ff=b64(v['ff'].astype(np.uint8)),
             rot=[float(x) for x in sorted(tr[(45058,n,45089)])[0][1]],pos=[float(x) for x in sorted(tr[(45058,n,45088)])[0][1]],scl=[float(x) for x in sorted(tr[(45058,n,45090)])[0][1]]) for n,v in o.items() if 'v' in v]   # one key per track
json.dump(dict(cams=out,meshes=meshes),open(sys.argv[1],'w'),separators=(',',':'))
