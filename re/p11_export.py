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
if len(sys.argv)>3:
    # p11_export.py OUT.json IMG_DUMP.json OUT_FX.bin: images and the face colour table as the init leaves them, read from the original's memory at frame 4625
    # by a hook on 0x26ec0 (scratch s26/hk_img.mjs): background [obj+0x20] (industr1.jpg through the demo's JPEG decoder, 512x256), flarec [obj+0x40]
    # (41x43), sprites skriver1 [+0x24], belien [+0x28], sortcirk [+0x30] (run-length rows decoded into pixels + drawn mask), colour table of the scene
    # material [+0x38] (0x3f110 object built from three 0x43880 gradients); plus the 256x256 opacity table T of row fn 0x82f07 (te2rb_fx.bin, same table)
    import zlib
    D=json.load(open(sys.argv[1])); S=json.load(open(sys.argv[2]))['4625'][0]
    fx=base64.b64decode(S['bg']['px'])+base64.b64decode(S['flare']['px'])
    D['sprites']={}
    for off in ('s24','s28','s30'):
        v=S[off]; D['sprites'][off]=dict(w=v['w'],h=v['h']); fx+=base64.b64decode(v['px'])+base64.b64decode(v['m'])
    T=zlib.decompress(open(H+'/../web/assets/te2rb_fx.bin','rb').read())
    fx+=T[-65536:]
    D['table']=S['table']
    open(sys.argv[3],'wb').write(zlib.compress(fx,9)); json.dump(D,open(sys.argv[1],'w'))
