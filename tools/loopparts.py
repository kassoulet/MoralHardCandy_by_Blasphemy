#!/usr/bin/env python3
"""tools/loopparts.py NOLOOP.json LOOP.json [RC_OLD RC_LOOP SHDIR]: the part table on the loop schedule (re/xmtime.py --loops) vs the
loop-free one (re/golden/rows.json). Part i shows frames K0..K1, K0 = 1 + first k with k*0.04 >= the row time of its start position
(the frame at a start time is still the previous part's, as in the loop-free table); shift = K0(loop) - K0(loop-free), whole frames.
With RC_OLD/RC_LOOP (tools/rcframes.mjs outputs of both schedules): per part, recompile frame K (loop) == frame K-shift (loop-free)?
With SHDIR: also writes SHDIR/pI/kNNNNN.bgrx.z symlinks = loop frame K under the loop-free number K-shift, so that
`node tools/portvsrc.mjs SHDIR/pI PART k0 k1` measures the current ports driven at loop-free frame K-shift (re/NOTES.md Session 30)."""
import json,os,sys,zlib
P=[0,0x409,0xb00,0xf00,0x1202,0x1600,0x1800,0x1d00,0x1e00,0x2010,0x2400,0x2500,0x2910,0x2c00,0x3200]   # part start positions, 0x10c790 table
NAMES=['part0','te2rb','part3','part4','part5','part6','part7','part8','part9','part10','part11','part12','part13','part14']
n=json.load(open(sys.argv[1]))['rows']; a=json.load(open(sys.argv[2]))['rows']
first=lambda rows,p: next(t for o,r,t,*_ in rows if (o<<8|r)>=p)
fr=lambda t: 0 if t==0 else 1+next(k for k in range(100000) if k*0.04>=t)
last=lambda rows: fr(first(rows,0x3200))-2   # the original exits at its end position: last frame 6368 (loop-free)
rd=lambda d,k: zlib.decompress(open(f'{d}/k{k:05d}.bgrx.z','rb').read()) if os.path.exists(f'{d}/k{k:05d}.bgrx.z') else None
out=[]
for i in range(14):
    s0,s1=first(n,P[i]),first(n,P[i+1]); t0,t1=first(a,P[i]),first(a,P[i+1])
    K0,k0=fr(t0),fr(s0); K1=fr(t1)-1 if i<13 else last(a); k1=fr(s1)-1 if i<13 else last(n); sh=K0-k0
    m=dict(i=i,port=NAMES[i],pos=hex(P[i]),t0=t0,t1=t1,K0=K0,K1=K1,shift=sh,k0=k0,k1=k1)
    if len(sys.argv)>4:
        same=diff=beyond=0
        for K in range(K0,K1+1):
            if K-sh>k1: beyond+=1; continue
            x,y=rd(sys.argv[4],K),rd(sys.argv[3],K-sh)
            if x==y: same+=1
            else: diff+=1
        m.update(same=same,differ=diff,beyond_old_end=beyond)
    if len(sys.argv)>5:
        d=f'{sys.argv[5]}/p{i}'; os.makedirs(d,exist_ok=True)
        for K in range(max(0,K0-1),K1+1):
            f=f'{d}/k{K-sh:05d}.bgrx.z'
            if os.path.lexists(f): os.remove(f)
            os.symlink(os.path.abspath(f'{sys.argv[4]}/k{K:05d}.bgrx.z'),f)
    out.append(m); print(json.dumps(m))
