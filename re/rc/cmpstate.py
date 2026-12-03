"""cmpstate.py GOLDCK.pkl JSPREFIX : compare a gold.py checkpoint (memory 0..0x6000000 + regs) with dumpstate.mjs output; prints differing byte ranges"""
import sys,pickle,zlib,json
d,m=pickle.load(open(sys.argv[1],'rb')); m=zlib.decompress(m); j=open(sys.argv[2]+'.mem','rb').read(); js=json.load(open(sys.argv[2]+'.json'))
print('regs gold',{k:hex(v) for k,v in d['regs'].items() if k!='EFLAGS'}); print('regs js  ',{k:hex(v&0xffffffff) for k,v in js['regs'].items()})
n=min(len(m),len(j)); diff=[]; i=0
import numpy as np
a=np.frombuffer(m[:n],np.uint8); b=np.frombuffer(j[:n],np.uint8); idx=np.nonzero(a!=b)[0]
print('differing bytes',len(idx))
runs=[]
for x in idx[:200000]:
    if runs and x-runs[-1][1]<=16: runs[-1][1]=x
    else: runs.append([x,x])
for r in runs[:30]: print(hex(r[0]),hex(r[1]),'gold',m[r[0]:min(r[1]+1,r[0]+16)].hex(),'js',j[r[0]:min(r[1]+1,r[0]+16)].hex())
print(len(runs),'runs')
