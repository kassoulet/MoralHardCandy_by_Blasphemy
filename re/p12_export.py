#!/usr/bin/env python3
"""p12_export.py OUT.json - part 12 (glowsph.3ds) scene data for web/part12.js: GeoSphere0 (raw 3DS vertices, 0x4160 matrix, faces, face flags,
node keys: one key per track; web/part12.js derives the engine's local vertices with te2rb.js localVertices, as for parts 7-11)."""
import sys,os,json,base64,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
import m3ds
f=np.float32
o,tr=m3ds.load(H+'/golden/dat/glowsph.3ds')
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
key=lambda n,c: [float(x) for x in sorted(tr[(45058,n,c)])[0][1]]
meshes=[dict(name=n,v=b64(v['v'].astype(f)),m=[float(x) for x in np.asarray(v['m'],f).ravel()],f=b64(v['f'].astype(np.uint16)),uv=b64(v['uv'].astype(f)),ff=b64(v['ff'].astype(np.uint8)),
             rot=key(n,45089),pos=key(n,45088),scl=key(n,45090)) for n,v in o.items() if isinstance(v,dict) and 'v' in v]
D=dict(meshes=meshes)
if len(sys.argv)>3:
    # p12_export.py OUT.json IMG_DUMP.json OUT_FX.bin: images and the face colour table read from the original's memory (see web/part12.js)
    import zlib
    S=json.load(open(sys.argv[2])); D.update(S['meta']); fx=b''.join(base64.b64decode(x) for x in S['bins'])
    open(sys.argv[3],'wb').write(zlib.compress(fx,9))
json.dump(D,open(sys.argv[1],'w'))
