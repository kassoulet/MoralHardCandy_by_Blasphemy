"""pngimg.py - the demo's PNG images as the engine holds them after loading, from the files of CANDY.DAT (re/golden/dat, re/extract_dat.py).
Equal, byte for byte on every drawn pixel and mask, to the images hooks had read from the original's memory (NOTES Session 31).
  sprite(name)  0x1de10: run-length sprite, pixel = (255 - A)<<24 | R<<16 | G<<8 | B where A > 0, 0 elsewhere; mask = A > 0
  rgb(name)     0x2f020 opaque image: R<<16 | G<<8 | B
  indexed(name) 0x2f010 8-bit image: palette indices + 256 palette entries R<<16 | G<<8 | B"""
import os,numpy as np
from PIL import Image
DAT=os.path.dirname(os.path.abspath(__file__))+'/golden/dat/'
def sprite(name):
    a=np.array(Image.open(DAT+name).convert('RGBA')).astype(np.uint32); h,w=a.shape[:2]; m=a[...,3]>0
    d=((255-a[...,3])<<24|a[...,0]<<16|a[...,1]<<8|a[...,2])*m
    return w,h,d.astype('<u4').tobytes()+m.astype(np.uint8).tobytes()
def rgb(name):
    a=np.array(Image.open(DAT+name).convert('RGB')).astype(np.uint32)
    return a.shape[1],a.shape[0],(a[...,0]<<16|a[...,1]<<8|a[...,2]).astype('<u4').tobytes()
def indexed(name):
    im=Image.open(DAT+name); assert im.mode=='P'; p=im.getpalette('RGB'); p=np.array(p+[0]*(768-len(p)),np.uint32).reshape(256,3)
    return im.size[0],im.size[1],np.array(im,np.uint8).tobytes(),(p[:,0]<<16|p[:,1]<<8|p[:,2]).astype('<u4').tobytes()
