#!/usr/bin/env python3
"""p6_export.py OUT.json OUT_FX.bin MEM_DUMP.json - part 6 (flares) data for web/part6.js.
Read from the original's memory at frame 2825 (tools/rchook.mjs on 0x22030 / 0x224a0; tables built at start-up, builders not traced):
  the curve tables 0x81074.. (weight bytes, weight sums, colour per level: the flat bytes 0x81000-0x81b00, indexed as the original does),
  the hermite basis tables of 0x112a7c (8 entries: samples n, intensity step, basis rows (n+1) x 4 floats, intensity offset),
  the C library rand seed (0x107c64) and the 9x8 tile grid (object +0x1c) when the part's first music row arrives (t = 112.94 s).
Music rows of the part (re/golden/rows.json, 112.94 <= t < 124.14: every row calls the handler 0x224a0).
FX: handfun2.png B,G,R,0 512x256 | flare1.png B,G,R,0 41x43 | ring23.png RGBA 23x23."""
import sys,os,json,base64,zlib,struct,numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))
b64=lambda a:base64.b64encode(bytes(a)).decode()
M=json.load(open(sys.argv[3]))
mem=M['mem']; basis=[]
for n,step,ptr,off in M['ents']:
    raw=bytes(M['basis'][str(ptr)])[:16*(n+1)]; basis.append(dict(n=n,step=step,off=off,b=list(struct.unpack('<%df'%(4*(n+1)),raw))))
rows=[r[2] for r in json.load(open(H+'/golden/rows.json'))['rows'] if 112.9<=r[2]<124.13]
json.dump(dict(lo=b64(mem['lo']),basis=basis,seed=M['seed'],grid=M['grid'],rows=rows),open(sys.argv[1],'w'),separators=(',',':'))
def bgrx(n):
    a=np.array(Image.open(H+'/golden/dat/'+n).convert('RGB')); x=np.zeros(a.shape[:2]+(4,),np.uint8); x[...,0]=a[...,2]; x[...,1]=a[...,1]; x[...,2]=a[...,0]; return x.tobytes()
open(sys.argv[2],'wb').write(zlib.compress(bgrx('handfun2.png')+bgrx('flare1.png')+np.array(Image.open(H+'/golden/dat/ring23.png').convert('RGBA')).tobytes(),9))
