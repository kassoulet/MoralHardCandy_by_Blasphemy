#!/usr/bin/env python3
"""p11_bluedot.py OUT.json - part 11's sprite [obj+0x2c] (bluedot.png, 31x31) for the grid branch 0x275f8 (web/part11.js), derived from the PNG with
the rule the three sprites read from memory follow exactly (skriver1, belien, sortcirk: all pixels, Session 30): pixel = (255 - A) << 24 | R << 16 | G << 8 | B
(R, G, B as stored in the PNG), drawn mask = A > 0. Not read from memory: an assumption that bluedot is converted like the other three."""
import sys,os,json,base64,numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))
im=np.array(Image.open(H+'/golden/dat/bluedot.png').convert('RGBA')).astype(np.uint32)
d=((255-im[...,3])<<24|im[...,0]<<16|im[...,1]<<8|im[...,2]).astype('<u4'); m=(im[...,3]>0).astype(np.uint8)
json.dump(dict(w=int(im.shape[1]),h=int(im.shape[0]),d=base64.b64encode(d.tobytes()).decode(),m=base64.b64encode(m.tobytes()).decode()),open(sys.argv[1],'w'))
