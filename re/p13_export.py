#!/usr/bin/env python3
"""p13_export.py OUT.json OUT_FX.bin DUMP.json - part 13 data for web/part13.js, read from the original's memory at frame 5305
(tools/rchook.mjs on 0x20280 / 0x2d1a0 with the scratch hook hk_ex13.mjs, re/NOTES.md Session 28): nothing here is derived from the DAT files.
JSON: the curve tables 0x81000-0x81b00 (weight bytes 0x81074, colours, and the zoom-feedback weights 0x816a0; rebuilt by the part's start call),
  the hermite basis tables of 0x112a7c (as p6_export.py), the image sizes.
FX (zlib): flarec B,G,R,x 41x43 | orange palette 256 dwords | snefnug1-4 pixels (dwords, w*h each) | orange 8-bit indices 512x256 |
  snefnug1-4 run masks (1 byte per pixel: inside a drawn run)."""
import sys,json,base64,zlib,struct
M=json.load(open(sys.argv[3]))['5305'][0]
d=lambda s:base64.b64decode(s)
basis=[]
for n,step,ptr,off in M['ents']:
    raw=d(M['basis'][str(ptr)])[:16*(n+1)]; basis.append(dict(n=n,step=step,off=off,b=list(struct.unpack('<%df'%(4*(n+1)),raw))))
J=dict(lo=M['lo'],basis=basis,flare=[M['flare']['w'],M['flare']['h']],orange=[M['orange']['w'],M['orange']['h']],snow=[[s['w'],s['h']] for s in M['snow']])
json.dump(J,open(sys.argv[1],'w'),separators=(',',':'))
fx=d(M['flare']['px'])+d(M['orange']['pal'])+b''.join(d(s['px']) for s in M['snow'])+d(M['orange']['ix'])+b''.join(d(s['m']) for s in M['snow'])
open(sys.argv[2],'wb').write(zlib.compress(fx,9))
