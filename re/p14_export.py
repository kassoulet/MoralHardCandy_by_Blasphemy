#!/usr/bin/env python3
"""p14_export.py OUT.json OUT_FX.bin DUMP.json VDUMP.json ITDUMP.json - part 14 data for web/part14.js, read from the original's memory at frame 5625 (tools/rchook.mjs on
0x24530 with the scratch hook hk_st14.mjs, re/NOTES.md Session 28): scrollbg [obj+0x30] (plain 128x128), checkers [obj+0x38] and blogo1 [obj+0x34]
(run-length sprites decoded into pixels + drawn mask); plus the 256x256 opacity table of row fn 0x82f07 (the same table as te2rb_fx.bin's last 64 KB).
VDUMP (scratch hook hk_v14.mjs at frame 5625): Box01's rest vertices (the init's copy: x, y, z, |v|, 1/|v|) and the engine's vertex normals
(vertex record +0x20, made by the scene loader, constant over the part). ITDUMP (scratch hook hk_it14.mjs on 0x3fd50): the face colour table (item +0x38, +0xc; built by the init from gradients 0x43880). From boxphere.3ds: Box01's faces and node keys (one key per track).
FX (zlib): bg dwords | checkers dwords, mask | logo dwords, mask | T | rest float32 x5 per vertex | normals float32 x3 per vertex."""
import sys,os,json,base64,zlib
H=os.path.dirname(os.path.abspath(__file__))
O=[e for e in json.load(open(sys.argv[3]))['5625'] if e[0]=='O'][0]; I=O[2]; d=base64.b64decode
fx=d(I['bg']['px'])+d(I['chk']['px'])+d(I['chk']['m'])+d(I['logo']['px'])+d(I['logo']['m'])+zlib.decompress(open(H+'/../web/assets/te2rb_fx.bin','rb').read())[-65536:]
V=[e for e in json.load(open(sys.argv[4]))['5625'] if e[0]=='O'][0][1]
import struct
rest=struct.pack('<%df'%len(V['rest']),*V['rest']); nrm=struct.pack('<%df'%len(V['nrm']),*V['nrm'])
fx+=rest+nrm
sys.path.insert(0,H); import m3ds, numpy as np
o,tr=m3ds.load(H+'/golden/dat/boxphere.3ds'); B=o['Box01']
key=lambda n,c: [float(x) for x in sorted(tr[(45058,n,c)])[0][1]]
mesh=dict(f=base64.b64encode(np.ascontiguousarray(B['f'].astype(np.uint16)).tobytes()).decode(),rot=key('Box01',45089),pos=key('Box01',45088),scl=key('Box01',45090))
table=json.load(open(sys.argv[5]))['5625'][0][7][1]
json.dump(dict(table=table,mesh=mesh,nv=len(V['nrm'])//3,bg=[I['bg']['w'],I['bg']['h']],chk=[I['chk']['w'],I['chk']['h']],logo=[I['logo']['w'],I['logo']['h']]),open(sys.argv[1],'w'))
open(sys.argv[2],'wb').write(zlib.compress(fx,9))
