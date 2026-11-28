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
v=n['v']; cx=f32(617.501); cy=f32(503.751)   # the engine's centre (not exactly the float32 bbox centre: 503.75098 there)   # engine source vertices (boot.mem 0x4442688..): bbox-centred, (vx-cx, vz-0.001, vy-cy), one rounding each (checked: 0 differing floats)
V=np.stack([(v[:,0].astype(np.float64)-np.float64(cx)).astype(f32),(v[:,2].astype(np.float64)-np.float64(f32(0.001))).astype(f32),(v[:,1].astype(np.float64)-np.float64(cy)).astype(f32)],1)
# light index thresholds: idx = trunc(128-126*(pi/2-acos d)*(2/pi)) (te2rb_light.idx); idx is decreasing in d. D[j] = largest float32 d with idx(d) >= j  (j=0..256; +2 = always, -2 = never)
Lg=np.longdouble; PIH=(Lg(0xc90fdaa2)*Lg(2)**32+Lg(0x2168c000))/Lg(2)**63
def idxf(d):
    d=Lg(d); ac=Lg(0) if d>=1 else Lg(np.pi) if d<=-1 else PIH-np.arctan2(d,np.sqrt(1-d*d))
    return int(np.trunc(Lg(128)-(Lg(1.5707963267948966)-ac)*Lg(126)*Lg(0.6366197723675814)))
def thr(j):
    if idxf(f32(-1))<j: return -2.0
    if idxf(f32(1))>=j: return 2.0
    lo,hi=np.array([-1],f32).view(np.int32)[0],np.array([1],f32).view(np.int32)[0]   # bit patterns: negatives are ordered backwards, so search in value space via nextafter steps on a monotone key
    a,b=f32(-1),f32(1)    # idx(a)>=j, idx(b)<j
    while True:
        m=f32((float(a)+float(b))/2)
        if m==a or m==b:
            return float(a)
        if idxf(m)>=j: a=m
        else: b=m
D=[thr(j) for j in range(257)]
ev=[(r[0]<<8|r[1],r[2]) for r in json.load(open('golden/rows.json'))['rows'] if 55.9<r[2]<75.6 and ((r[0]<<8|r[1]) in (0xb10,0xb20,0xc00,0xc08,0xc10,0xc18) or r[1]%4==2)]   # the only rows the handler 0x2bd30 reacts to
mat=base64.b64decode(json.load(open('golden/p3dump.json'))['mat'])
d=dict(v=b64(V),thr=b64(np.array(D,f32)),f=b64(n['f'].astype(np.uint16)),t=[float(x) for x in tt],mat=base64.b64encode(mat).decode(),ev=ev)
json.dump(d,open(sys.argv[1],'w'),separators=(',',':'))
rgba=lambda nm:np.array(Image.open(f'golden/dat/{nm}.png').convert('RGBA')).tobytes()
bi=np.array(Image.open('golden/dat/biku2.png').convert('RGB')); x=np.zeros((256,512,4),np.uint8); x[:,:,0]=bi[:,:,2]; x[:,:,1]=bi[:,:,1]; x[:,:,2]=bi[:,:,0]
m=zlib.decompress(open('golden/boot.mem','rb').read()); import struct; p=struct.unpack('<I',m[0x113328:0x11332c])[0]
open(sys.argv[2],'wb').write(zlib.compress(x.tobytes()+rgba('sekskant')+rgba('cirkmat')+b''.join(rgba('knap%d'%i) for i in range(1,5))+m[p:p+65536],9))
print('ok',len(ev),'events')
