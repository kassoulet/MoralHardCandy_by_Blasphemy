#!/usr/bin/env python3
"""p11_export.py OUT.json - part 11 (cigar.3ds) scene data for web/part11.js: Camera01 position/target/roll keys (engine axes (x,z,y); tangents from
re/x87tang.py, the engine's own tangent code, as for parts 2, 4, 7 and 10) and Box01 (raw 3DS vertices, 0x4160 matrix, faces, face flags, node keys:
one key per track; web/part11.js derives the engine's local vertices with te2rb.js localVertices)."""
import sys,os,json,base64,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
import m3ds,x87tang
f=np.float32
o,tr=m3ds.load(H+'/golden/dat/cigar.3ds')
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
cam={}
for name,key,sw in (('pos',(45059,'Camera01',45088),1),('tgt',(45060,'Camera01',45088),1),('roll',(45059,'Camera01',45092),0)):
    s=sorted(tr[key]); fr=np.array([a for a,_ in s],float); P=np.array([b for _,b in s],f)
    if sw: P=P[:,[0,2,1]]
    ti,to=x87tang.tangents(fr,P if sw else np.pad(P,((0,0),(0,2)))); n=P.shape[1]
    cam[name]=[dict(f=float(fr[i]),v=[float(x) for x in P[i]],ti=[float(x) for x in ti[i,:n]],to=[float(x) for x in to[i,:n]]) for i in range(len(fr))]
key=lambda n,c: [float(x) for x in sorted(tr[(45058,n,c)])[0][1]]
meshes=[dict(name=n,v=b64(v['v'].astype(f)),m=[float(x) for x in np.asarray(v['m'],f).ravel()],f=b64(v['f'].astype(np.uint16)),ff=b64(v['ff'].astype(np.uint8)),
             rot=key(n,45089),pos=key(n,45088),scl=key(n,45090)) for n,v in o.items() if isinstance(v,dict) and 'v' in v]
json.dump(dict(cam=cam,meshes=meshes),open(sys.argv[1],'w'))
