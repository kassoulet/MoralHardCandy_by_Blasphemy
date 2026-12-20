#!/usr/bin/env python3
"""p10_cirkel.py OUT.bin - part 10's overlay sprites [obj+0x38..0x44] (cirkel1-4.png, 512x256 each) for render branch 0x2823a (web/part10.js), derived
from the PNGs with the rule the sprites read from memory follow (part 11, Session 30): pixel = (255 - A)<<24 | R<<16 | G<<8 | B, drawn mask = A > 0
(an assumption for these four), then the 256x256 opacity table T of row fn 0x82f07 (= the last 65536 bytes of te2rb_fx.bin, as p11_export.py).
Layout (zlib): 4 x [512*256 u32 pixels, 512*256 mask bytes], T."""
import sys,os,zlib,numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); out=b''
for i in range(1,5):
    im=np.array(Image.open(f'{H}/golden/dat/cirkel{i}.png').convert('RGBA')).astype(np.uint32)
    assert im.shape==(256,512,4)
    out+=((255-im[...,3])<<24|im[...,0]<<16|im[...,1]<<8|im[...,2]).astype('<u4').tobytes()+(im[...,3]>0).astype(np.uint8).tobytes()
out+=zlib.decompress(open(H+'/../web/assets/te2rb_fx.bin','rb').read())[-65536:]
open(sys.argv[1],'wb').write(zlib.compress(out,9))
