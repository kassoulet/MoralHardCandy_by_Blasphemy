#!/usr/bin/env python3
"""p7_export.py OUT.json [ITEMS_DUMP.json OUT_FX.bin SPRITES_DUMP.json] - part 7 (lysobj.3ds) scene data for web/part7.js: position/target keys of Camera01/02/03 (frame, value in engine axes (x,z,y),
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
MATS=o['__materials__']
def facemat(v):   # material index (file order of the 0xAFFF chunks) per face, from the 0x4130 chunks
    a=np.zeros(len(v['f']),np.uint8)
    for name,faces in v.get('mat',[]): a[faces]=MATS.index(name)
    return a
meshes=[dict(name=n,v=b64(v['v'].astype(f)),m=[float(x) for x in np.asarray(v['m'],f).ravel()],f=b64(v['f'].astype(np.uint16)),ff=b64(v['ff'].astype(np.uint8)),mat=b64(facemat(v)),
             rot=[float(x) for x in sorted(tr[(45058,n,45089)])[0][1]],pos=[float(x) for x in sorted(tr[(45058,n,45088)])[0][1]],scl=[float(x) for x in sorted(tr[(45058,n,45090)])[0][1]]) for n,v in o.items() if isinstance(v,dict) and 'v' in v]   # one key per track
extra={}
if len(sys.argv)>2:
    # colour tables of the 4 engine materials (256 x 0xRRGGBB by light index, material +0xc) and which one each mesh's faces use: read from the
    # original's memory / observed in its polygon items at frame 3105 (rcitems_x dump; the builder of the tables and the assignment are not traced)
    TB=json.load(open(sys.argv[2]))['tables']; addrs=sorted(int(a) for a in TB if a.isdigit())
    import base64
    extra['tables']=[b64(np.array(TB[str(a)],np.uint32)) for a in addrs]
    A,B,C,D=range(4)   # addresses in increasing order: 0x46b6758 (A), 0x46b6b68 (B, half-add span 0x834ce), 0x46b6f78 (C), 0x46b7388 (D)
    tab=lambda n: D if n.startswith('Tube') and n!='Tube15' or n=='Cylinder01' else B if n=='vinduer01' else C if n in ('arrow01','arrow02','Object03') else A
    for m in meshes: m['table']=tab(m['name'])
    import zlib
    from PIL import Image
    fx=np.array(Image.open(H+'/golden/dat/bluebg.png').convert('RGB'),np.uint8).tobytes()
    # sprites the init composes (gradients 0x43770, 0x43880, filter 0x43990, font text 0x3f110 over streger/stregerl/circlex/...): read from the
    # original's memory at frame 3105 (hook on 0x295c0, part object +0x38, +0x40, +0x48, +0xe4, +0xe8, +0xec). The engine stores them as
    # run-length rows (image +8: one pointer per row; n > 0 skips n pixels, n < 0 is followed by -n engine dwords, byte 3 = 255 - alpha):
    # decoded by the hook into pixels + a drawn/skipped mask.
    S=json.load(open(sys.argv[4]))['3105'][0]; extra['sprites']=[]
    for off in ('38','40','48','e4','e8','ec'):
        v=S[off]; extra['sprites'].append(dict(off=off,w=v['w'],h=v['h']))
        fx+=base64.b64decode(v['px'])+base64.b64decode(v['m'])
    open(sys.argv[3],'wb').write(zlib.compress(fx,9))
json.dump(dict(cams=out,meshes=meshes,materials=MATS,**extra),open(sys.argv[1],'w'),separators=(',',':'))
