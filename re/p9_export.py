#!/usr/bin/env python3
"""p9_export.py OUT.json - part 9 (spiff1.3ds) scene data for web/part9.js: per mesh the raw 3DS vertices, the 0x4160 matrix, faces, face flags,
material index per face and node keys (web/part9.js derives the engine's local vertices with te2rb.js localVertices, as for parts 4 and 7)."""
import sys,os,json,base64,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
import m3ds
f=np.float32
o,tr=m3ds.load(H+'/golden/dat/spiff1.3ds')
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
MATS=o.get('__materials__',[])
def facemat(v):
    a=np.zeros(len(v['f']),np.uint8)
    for name,faces in v.get('mat',[]): a[faces]=MATS.index(name)
    return a
key=lambda n,c: [float(x) for x in sorted(tr[(45058,n,c)])[0][1]] if (45058,n,c) in tr else None
meshes=[dict(name=n,v=b64(v['v'].astype(f)),m=[float(x) for x in np.asarray(v['m'],f).ravel()],f=b64(v['f'].astype(np.uint16)),ff=b64(v['ff'].astype(np.uint8)),
             mat=b64(facemat(v)),rot=key(n,45089),pos=key(n,45088),scl=key(n,45090)) for n,v in o.items() if isinstance(v,dict) and 'v' in v]
o,tr=m3ds.load(H+'/golden/dat/4xbold.3ds')   # second scene, swapped in by the event handler's case 5 (0x232e6)
meshesB=[dict(name=n,v=b64(v['v'].astype(f)),m=[float(x) for x in np.asarray(v['m'],f).ravel()],f=b64(v['f'].astype(np.uint16)),ff=b64(v['ff'].astype(np.uint8)),
             mat=b64(facemat(v)),rot=key(n,45089),pos=key(n,45088),scl=key(n,45090)) for n,v in o.items() if isinstance(v,dict) and 'v' in v]
json.dump(dict(meshes=meshes,meshesB=meshesB,materials=MATS),open(sys.argv[1],'w'))
if len(sys.argv)>2:
    # p9_export.py OUT.json ITEMS_DUMP.json IMAGES_DUMP.json OUT_FX.bin: read from the original's memory (said so in web/part9.js):
    # the two colour tables of the flat faces (rcitems_x dumps, frames 3865 and 4070: GeoSphere0 -> the half-add one, inner -> the average one, 4xbold's GeoSphere0 -> a third half-add one, observed)
    # and the images as the init leaves them at frame 3865 (hook on 0x22cc0: 8-bit background [obj+0x10] + its palette at image +0x1c,
    # the run-length strip sprite [obj+0x14] decoded to pixels + drawn mask)
    import zlib
    D=json.load(open(sys.argv[1])); TB=json.load(open(sys.argv[2]))['tables']
    D['tables']=[b64(np.array(TB[a],np.uint32)) for a in ('77883368','77894040')]
    D['tableB']=b64(np.array(json.load(open(sys.argv[2].replace('p9it.json','p9it40.json')))['tables']['77895080'],np.uint32))   # 4xbold's GeoSphere0 (frame 4070 dump)
    I=json.load(open(sys.argv[3]))['3865'][1]; dec=base64.b64decode
    fx=dec(I['bg']['ix'])+dec(I['bg']['pal']); s=I['s14']; D['strip']=dict(w=s['w'],h=s['h']); fx+=dec(s['px'])+dec(s['m'])
    open(sys.argv[4],'wb').write(zlib.compress(fx,9)); json.dump(D,open(sys.argv[1],'w'))
