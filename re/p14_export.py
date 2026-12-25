#!/usr/bin/env python3
"""p14_export.py OUT.json OUT_FX.bin - part 14 data for web/part14.js, from the DAT files only (since Session 31): scrollbg.png [obj+0x30], checkers.png
[obj+0x38] and blogo1.png [obj+0x34] (sprites: pixels + drawn mask); the 256x256 opacity table of row fn 0x82f07 (the last 64 KB of te2rb_fx.bin);
Box01 of boxphere.3ds: raw vertices, 0x4160 matrix, keyframer pivot (0xB013: (0, -1.3e-13, 49.999996)), faces, node keys (one key per track).
web/part14.js derives the engine's rest vertices and vertex normals from them.  FX (zlib): bg dwords | checkers dwords, mask | logo dwords, mask | T."""
import sys,os,json,base64,zlib
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
import m3ds,pngimg,numpy as np
bg,chk,logo=pngimg.rgb('scrollbg.png'),pngimg.sprite('checkers.png'),pngimg.sprite('blogo1.png')
fx=bg[2]+chk[2]+logo[2]+zlib.decompress(open(H+'/../web/assets/te2rb_fx.bin','rb').read())[-65536:]
F=H+'/golden/dat/boxphere.3ds'; o,tr=m3ds.load(F); B=o['Box01']
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
key=lambda n,c: [float(x) for x in sorted(tr[(45058,n,c)])[0][1]]
mesh=dict(v=b64(B['v'].astype(np.float32)),m=[float(x) for x in B['m'].ravel()],pivot=m3ds.pivots(F)['Box01'],f=b64(B['f'].astype(np.uint16)),
          rot=key('Box01',45089),pos=key('Box01',45088),scl=key('Box01',45090))
json.dump(dict(mesh=mesh,bg=bg[:2],chk=chk[:2],logo=logo[:2]),open(sys.argv[1],'w'))
open(sys.argv[2],'wb').write(zlib.compress(fx,9))
