#!/usr/bin/env python3
"""pngcheck.py : the images of parts 8-14 in web/assets that hooks had read from the original's memory, against the PNG files of CANDY.DAT loaded with pngimg.py.
Prints differing pixels (colour + alpha where drawn, or 24-bit colour for opaque images; mask) per image; the exit code is 1 if any differs. Run with ~/venv/bin/python."""
import json,os,sys,zlib,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import pngimg
A=os.path.dirname(os.path.abspath(__file__))+'/../web/assets/'; bad=0
J=lambda n:json.load(open(A+n+'.json'))
class Fx:
    def __init__(s,n): s.b=zlib.decompress(open(A+n+'.bin','rb').read()); s.o=0
    def cut(s,t,n): a=np.frombuffer(s.b,t,n,s.o); s.o+=a.nbytes; return a
def report(tag,name,n): global bad; bad+=n; print(f'{tag:10} {name:14} {n} differing')
def cmp_sprite(tag,px,m,w,h,name):
    W,H,b=pngimg.sprite(name); d=np.frombuffer(b,'<u4',W*H); q=np.frombuffer(b,np.uint8,W*H,4*W*H); report(tag,name,w*h if (W,H)!=(w,h) else int((q!=m).sum()+(d!=px)[m>0].sum()))
def spr(tag,r,w,h,name): px=r.cut('<u4',w*h); cmp_sprite(tag,px,r.cut(np.uint8,w*h),w,h,name)
def opaque(tag,px,name): d=np.frombuffer(pngimg.rgb(name)[2],'<u4'); report(tag,name,len(px) if len(px)!=len(d) else int(((px^d)&0xffffff!=0).sum()))
def indexed(tag,ix,pal,name): _,_,i,p=pngimg.indexed(name); i=np.frombuffer(i,np.uint8); p=np.frombuffer(p,'<u4'); report(tag,name,int((p[i]!=(pal[ix]&0xffffff)).sum()))
B=512*256
d=J('part8'); r=Fx('part8_fx'); r.cut('<u4',B); ix=r.cut(np.uint8,512*d['man_h']); indexed('part 8',ix,r.cut('<u4',256),'magnet.png')
for s,n in zip(d['sprites'],('patt','manboy','walking')): spr('part 8',r,s['w'],s['h'],n+'.png')
d=J('part9'); r=Fx('part9_fx'); ix=r.cut(np.uint8,B); indexed('part 9',ix,r.cut('<u4',256),'vly4.png'); spr('part 9',r,d['strip']['w'],d['strip']['h'],'valser.png')
d=J('part10')['sprite']; spr('part 10',Fx('part10_fx'),d['w'],d['h'],'babs2b.png')
d=J('part11')['sprites']; r=Fx('part11_fx'); r.cut('<u4',B); opaque('part 11',r.cut('<u4',41*43),'flarec.png')
for k,n in (('s24','skriver1'),('s28','belien'),('s30','sortcirk')): spr('part 11',r,d[k]['w'],d[k]['h'],n+'.png')
d=J('part12'); r=Fx('part12_fx'); r.cut('<u4',B); spr('part 12',r,64,160,'ioright.png'); spr('part 12',r,90,89,'hulstrim.png')
for w,h in d['font']['glyphs']: r.cut('<u4',w*h); r.cut(np.uint8,w*h)
opaque('part 12',r.cut('<u4',256*64).reshape(64,256)[:,:64].ravel(),'kaspar2.png')
d=J('part13'); r=Fx('part13_fx'); opaque('part 13',r.cut('<u4',41*43),'flarec.png'); pal=r.cut('<u4',256); P=[r.cut('<u4',w*h) for w,h in d['snow']]; indexed('part 13',r.cut(np.uint8,B),pal,'orange.png')
for i,(w,h) in enumerate(d['snow']): cmp_sprite('part 13',P[i],r.cut(np.uint8,w*h),w,h,f'snefnug{i+1}.png')
d=J('part14'); r=Fx('part14_fx'); opaque('part 14',r.cut('<u4',128*128),'scrollbg.png'); spr('part 14',r,*d['chk'],'checkers.png'); spr('part 14',r,*d['logo'],'blogo1.png')
sys.exit(bad>0)
