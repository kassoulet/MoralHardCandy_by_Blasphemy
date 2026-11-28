#!/usr/bin/env python3
"""p3_export.py OUT.json OUT_FX.bin - part 3 (56-75.2 s) data for web/part3.js, built from the 3DS / PNGs / events (no engine dumps except the material colour table):
NGon01 engine-space vertices + faces (bikube2.3ds), node translation, material colour table (256 dwords, dump of the material the faces point to), music events.
FX.bin (deflate): biku2 RGB 512x256x4 | sekskant 195x168 RGBA | cirkmat 30x109 RGBA | knap1..4 67x67 RGBA | blend table T (65536)."""
import sys,os,json,base64,pickle,zlib,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import m3ds,te2rb_f32 as F
from PIL import Image
f32=np.float32; b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
o,tr=m3ds.load('golden/dat/bikube2.3ds'); n=o['NGon01']; tt=n['m'][3]
V=F.engine_vertices(n['v'],tt)
ev=[(r[0]<<8|r[1],r[2]) for r in json.load(open('golden/rows.json'))['rows'] if 55.9<r[2]<75.6 and ((r[0]<<8|r[1]) in (0xb10,0xb20,0xc00,0xc08,0xc10,0xc18) or r[1]%4==2)]
mat=base64.b64decode(json.load(open('golden/p3dump.json'))['mat'])
d=dict(v=b64(V),f=b64(n['f'].astype(np.uint16)),t=[float(x) for x in tt],mat=base64.b64encode(mat).decode(),ev=ev)
json.dump(d,open(sys.argv[1],'w'),separators=(',',':'))
rgba=lambda nm:np.array(Image.open(f'golden/dat/{nm}.png').convert('RGBA')).tobytes()
bi=np.array(Image.open('golden/dat/biku2.png').convert('RGB')); x=np.zeros((256,512,4),np.uint8); x[:,:,0]=bi[:,:,2]; x[:,:,1]=bi[:,:,1]; x[:,:,2]=bi[:,:,0]
m=zlib.decompress(open('golden/boot.mem','rb').read()); import struct; p=struct.unpack('<I',m[0x113328:0x11332c])[0]
open(sys.argv[2],'wb').write(zlib.compress(x.tobytes()+rgba('sekskant')+rgba('cirkmat')+b''.join(rgba('knap%d'%i) for i in range(1,5))+m[p:p+65536],9))
print('ok',len(ev),'events')
