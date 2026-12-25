#!/usr/bin/env python3
"""p8_export.py OUT.json - part 8 (flares.3ds) scene data for web/part8.js: per mesh the raw 3DS vertices, the 0x4160 matrix, faces, face flags,
material index per face and node keys (web/part8.js derives the engine's local vertices with te2rb.js localVertices, as for parts 4 and 7)."""
import sys,os,json,base64,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
import m3ds
f=np.float32
o,tr=m3ds.load(H+'/golden/dat/flares.3ds')
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
MATS=o.get('__materials__',[])
def facemat(v):
    a=np.zeros(len(v['f']),np.uint8)
    for name,faces in v.get('mat',[]): a[faces]=MATS.index(name)
    return a
key=lambda n,c: [float(x) for x in sorted(tr[(45058,n,c)])[0][1]] if (45058,n,c) in tr else None
meshes=[dict(name=n,v=b64(v['v'].astype(f)),m=[float(x) for x in np.asarray(v['m'],f).ravel()],f=b64(v['f'].astype(np.uint16)),ff=b64(v['ff'].astype(np.uint8)),
             mat=b64(facemat(v)),rot=key(n,45089),pos=key(n,45088),scl=key(n,45090)) for n,v in o.items() if isinstance(v,dict) and 'v' in v]
json.dump(dict(meshes=meshes,materials=MATS),open(sys.argv[1],'w'))
if len(sys.argv)>2:
    # p8_export.py OUT.json BG OUT_FX.bin: background [obj+0x30] = kage.jpg as the demo's JPEG decoder leaves it, read from the original's memory
    # (hook on 0x21910, frame 3705; Pillow's decoder differs); BG = a file starting with its 512x256 dwords, zlib (a previous OUT_FX.bin); everything else from the PNGs the init 0x213f0 loads: [obj+0x34] = magnet.png (8-bit),
    # sprites [obj+0x38], [obj+0x3c], [obj+0x40] = patt.png, manboy.png, walking.png
    import zlib,pngimg
    D=json.load(open(sys.argv[1])); bg=zlib.decompress(open(sys.argv[2],'rb').read())[:512*256*4]
    w,h,ix,pal=pngimg.indexed('magnet.png'); fx=bg+ix+pal; D['man_h']=h; D['sprites']=[]
    for k,name in (('s38','patt'),('s3c','manboy'),('s40','walking')):
        w,h,px=pngimg.sprite(name+'.png'); D['sprites'].append(dict(key=k,w=w,h=h)); fx+=px
    open(sys.argv[3],'wb').write(zlib.compress(fx,9)); json.dump(D,open(sys.argv[1],'w'))
