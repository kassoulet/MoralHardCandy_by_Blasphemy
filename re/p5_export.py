#!/usr/bin/env python3
"""p5_export.py OUT.json OUT_FX.bin - part 5 (boxpipe2.3ds) data for web/part5.js, from the DAT files only (since Session 31).
Box05: raw 3DS vertices, 0x4160 matrix, keyframer pivot, faces and node keys; web/part5.js derives the engine's vertices (te2rb.js localVertices) and the
node matrix (part7.js nodeMatrix), equal to the ones read from memory before.
Music events: the rows the handler 0x1f0e0 reacts to (re/golden/rows.json). FX: havn2.png as B,G,R,0 512x256 | takeaway.png RGBA 107x16."""
import sys,os,json,base64,zlib,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import m3ds
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
o,tr=m3ds.load(H+'/golden/dat/boxpipe2.3ds')
B=o['Box05']; key=lambda c: [float(x) for x in sorted(tr[(45058,'Box05',c)])[0][1]]
mesh=dict(v=b64(B['v'].astype(np.float32)),m=[float(x) for x in B['m'].ravel()],pivot=m3ds.pivots(H+'/golden/dat/boxpipe2.3ds')['Box05'],
          f=b64(B['f'].astype(np.uint16)),rot=key(45089),pos=key(45088),scl=key(45090))
CODES=(0x1300,0x1304,0x1310,0x1400,0x1500,0x1510,0x1514,0x1520)
ev=[(r[0]<<8|r[1],r[2]) for r in json.load(open(H+'/golden/rows.json'))['rows'] if 92.3<r[2]<113 and (r[0]<<8|r[1]) in CODES]
json.dump(dict(mesh=mesh,ev=ev),open(sys.argv[1],'w'),separators=(',',':'))
bg=np.array(Image.open(H+'/golden/dat/havn2.png').convert('RGB')); x=np.zeros((256,512,4),np.uint8); x[:,:,0]=bg[:,:,2]; x[:,:,1]=bg[:,:,1]; x[:,:,2]=bg[:,:,0]
open(sys.argv[2],'wb').write(zlib.compress(x.tobytes()+np.array(Image.open(H+'/golden/dat/takeaway.png').convert('RGBA')).tobytes(),9))
