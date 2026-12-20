#!/usr/bin/env python3
"""p10_sprites.py OUT.json - part 10's sprites [obj+0x70] (sugarlov.png) and [obj+0x74] (belien.png) for render branch 0x282c7 (web/part10.js), derived
from the PNGs with the rule the sprites read from memory follow (Session 30): pixel = (255 - A)<<24 | R<<16 | G<<8 | B, mask A > 0 (an assumption here)."""
import sys,os,json,base64,numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); out={}
for key,name in (('s70','sugarlov'),('s74','belien')):
    im=np.array(Image.open(f'{H}/golden/dat/{name}.png').convert('RGBA')).astype(np.uint32)
    d=((255-im[...,3])<<24|im[...,0]<<16|im[...,1]<<8|im[...,2]).astype('<u4'); m=(im[...,3]>0).astype(np.uint8)
    out[key]=dict(file=name+'.png',w=int(im.shape[1]),h=int(im.shape[0]),d=base64.b64encode(d.tobytes()).decode(),m=base64.b64encode(m.tobytes()).decode())
json.dump(out,open(sys.argv[1],'w'))
