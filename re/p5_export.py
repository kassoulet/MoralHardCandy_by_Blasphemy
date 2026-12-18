#!/usr/bin/env python3
"""p5_export.py OUT.json OUT_FX.bin SRC_DUMP.json ITEMS_DUMP.json - part 5 (boxpipe2.3ds) data for web/part5.js.
Box05 engine-space source vertices: read from the original's memory at frame 2310 (hook on 0x1ebc0, the mesh's source vertex list; the
3DS -> engine conversion through its XFORM matrix (rotation with 1e-16/8e-8 noise, translation 42) is not traced yet). Faces: the 3DS face list.
Material colour table (256 x 0xRRGGBB by light index): read from memory (material +0xc, builder not traced).
Music events: the rows the handler 0x1f0e0 reacts to (re/golden/rows.json). FX: havn2.png as B,G,R,0 512x256 | takeaway.png RGBA 107x16."""
import sys,os,json,base64,zlib,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import m3ds
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
o,_=m3ds.load(H+'/golden/dat/boxpipe2.3ds')
S=json.load(open(sys.argv[3]))['2310'][0]; V=np.array(S['objs'][0],np.float32); assert V.size==2688*3
T=json.load(open(sys.argv[4]))['tables']; mat=np.array(T[str(0x4595858)],np.uint32)
CODES=(0x1300,0x1304,0x1310,0x1400,0x1500,0x1510,0x1514,0x1520)
ev=[(r[0]<<8|r[1],r[2]) for r in json.load(open(H+'/golden/rows.json'))['rows'] if 92.3<r[2]<113 and (r[0]<<8|r[1]) in CODES]
json.dump(dict(v=b64(V),f=b64(o['Box05']['f'].astype(np.uint16)),mat=b64(mat),ev=ev),open(sys.argv[1],'w'),separators=(',',':'))
bg=np.array(Image.open(H+'/golden/dat/havn2.png').convert('RGB')); x=np.zeros((256,512,4),np.uint8); x[:,:,0]=bg[:,:,2]; x[:,:,1]=bg[:,:,1]; x[:,:,2]=bg[:,:,0]
open(sys.argv[2],'wb').write(zlib.compress(x.tobytes()+np.array(Image.open(H+'/golden/dat/takeaway.png').convert('RGBA')).tobytes(),9))
