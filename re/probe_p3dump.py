#!/usr/bin/env python3
"""probe_p3dump.py (copy of probe_p3 header + capture of the part-3 object o at every 0x2af00 call -> OUT/cap.pkl)\n"""
"""probe_p3.py SNAP T0 T1 STEP OUTDIR - harness.py, then re-run the load-time lighting 0x366d0 (-> 0x347e0 per Tube/Sphere face, light vector (1,0,0), see 0x291df) on the loaded scene and dump per call: the 4x4 matrix at 0x31690 (EBX), face normal in, vector out, face +0x58 -> re/golden/light.pkl.\nprobe_meshes.py SNAP T0 T1 STEP OUTDIR - harness.py plus: dump all faces of the three te2rb meshes (light index +0x58, normal, vertices) and the material colour table to ~/tmp/claude/claude-1000/meshes.pkl (copy to re/golden/meshes.pkl).\nharness.py SNAP T0 T1 STEP OUTDIR - golden frames of the ORIGINAL CANDYD.EXE.

SNAP = file prefix made by snap.py (OUT.mem + OUT.st: state at the main loop 0x1dca7 after all assets are loaded).
The demo clock is the double at [0x10c7e8] (seconds). The program recomputes it from the PIT clock every iteration unless the pause flag
[0x10c7f0] ('p' key in the original) is set; we set the pause flag and write t ourselves, so frame(t) is exactly what the original draws at demo time t.
One main-loop iteration (0x1dc97 -> back) = one render. The 640x480 truecolor LFB (0x30000000) is dumped as PNG for t = T0, T0+STEP, ... (seconds).
Run WITHOUT -I (unicorn).  env: BPP (default 32: bytes per pixel 4, B G R X)"""
import sys,os,pickle,zlib,struct,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import emucore as E
from unicorn import *
import numpy as np
from PIL import Image
SNAP,T0,T1,STEP,OUT=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4]),sys.argv[5]
os.makedirs(OUT,exist_ok=True)
st=pickle.load(open(SNAP+'.st','rb'))
mem=zlib.decompress(open(SNAP+'.mem','rb').read()); E.mu.mem_write(0,mem); del mem
E.mu.mem_write(E.GDT,st['gdt']); E.mu.mem_write(E.LDT,st['ldt'])
E.files.clear(); E.files.update({k:list(v) for k,v in st['files'].items()}); E.nextfd[0]=st['nextfd']; E.vectors.update(st['vectors'])
E.arena_ptr[0]=st['arena']; E.dosptr[0]=st['dosptr']; E.nextsel[0]=st['nextsel']; E.curmode[0]=st['curmode']; E.clk[0]=st['clk']; E.ports.update(st['ports'])
for r,v in st['regs'].items(): E.mu.reg_write(E.R(r),v)
LOOP=0x1dca7; TIME=0x10c7e8; PAUSE=0x10c7f0
iters=[0]
surf=[None]
def frame_png(t,name):
    # the demo renders into a 32bpp surface object (w,h,pitch,buf at +0,+4,+8,+0x10; 512x256) that 0x54d33 converts to the 24bpp LFB
    # (that final blit is broken in our emulation: its destination is garbage), so grab the source surface and letterbox it into 640x480
    w,h,p,buf=surf[0]; raw=bytes(E.mu.mem_read(buf,p*h)); a=np.frombuffer(raw,np.uint8).reshape(h,p)[:, :w*4].reshape(h,w,4)
    img=np.zeros((480,640,3),np.uint8); y0=(480-h)//2; x0=(640-w)//2; img[y0:y0+h,x0:x0+w]=a[:,:,2::-1]
    Image.fromarray(img).save(name)
def run_to_loop(maxn=2_000_000_000):
    # run until the next arrival at LOOP (hook stops the CPU)
    E.mu.emu_start(E.ireg('EIP'),0,count=maxn)
hit=[0]; skip=[0]
def at_loop(uc,a,sz,_):
    if skip[0]: skip[0]=0; return
    hit[0]+=1; uc.emu_stop()
E.mu.hook_add(UC_HOOK_CODE,at_loop,begin=LOOP,end=LOOP)
E.mu.mem_write(PAUSE,b'\x01')
import json
ROWS=json.load(open(os.environ.get('ROWS',SNAP.rsplit('/',1)[0]+'/rows.json')))['rows']
SENT=0x1dcb1; fed=[0]; mode=['loop']
def at_sent(uc,a,sz,_):
    if mode[0]=='ev': uc.emu_stop()
E.mu.hook_add(UC_HOOK_CODE,at_sent,begin=SENT,end=SENT)
def u32(a): return struct.unpack('<I',bytes(E.mu.mem_read(a,4)))[0]
def feed(t):
    """queue the music rows up to demo time t into the ring (what the MIDAS sync callback does), then let 0x1d800 consume them (no render)"""
    todo=[r for r in ROWS[fed[0]:] if r[2]<=t]
    for i in range(0,len(todo),128):
        for od,row,rt,_,_ in todo[i:i+128]:
            idx=u32(0x10d0ac); a=0x10c8ac+8*(idx&0xff)
            E.mu.mem_write(a,struct.pack('<II',(od<<8)|row,int(rt*1000)+u32(0x10d0b4))); E.mu.mem_write(0x10d0ac,struct.pack('<I',idx+1))
        E.mu.mem_write(0x112a60,struct.pack('<I',500)); E.mu.mem_write(0x112a68,struct.pack('<I',1193181))   # clock = 500 s: every event is due
        esp=E.ireg('ESP')-4; E.mu.mem_write(esp,struct.pack('<I',SENT)); E.mu.reg_write(E.R('ESP'),esp)
        mode[0]='ev'; E.mu.emu_start(0x1d800,0,count=100_000_000); mode[0]='loop'
        E.mu.reg_write(E.R('ESP'),esp+4); E.mu.reg_write(E.R('EIP'),LOOP)
    fed[0]+=len(todo); print('fed',fed[0],flush=True)
def at_wait(uc,a,sz,_):   # 0x1d400 spins until the timer ISR bumps [0x10c7f8]: do it for it
    uc.mem_write(0x10c7f8,struct.pack('<I',(u32(0x10c7f4)+1)&0xffffffff))
E.mu.hook_add(UC_HOOK_CODE,at_wait,begin=0x1d490,end=0x1d490)
def hb(uc,a,sz,_):
    d=E.ireg('EBP'); surf[0]=(u32(d),u32(d+4),u32(d+8),u32(d+16))
E.mu.hook_add(UC_HOOK_CODE,hb,begin=0x54d51,end=0x54d51)
OBJ=[0]
MESH=[]
def hm(uc,a,sz,_):
    o=E.ireg('EAX')
    if o not in MESH: MESH.append(o)
E.mu.hook_add(UC_HOOK_CODE,hm,begin=0x32640,end=0x32640)
def h29(uc,a,sz,_): OBJ[0]=E.ireg('EAX')
E.mu.hook_add(UC_HOOK_CODE,h29,begin=0x29da0,end=0x29da0)

CAP=[]
def mem(a,n): return bytes(E.mu.mem_read(a,n))
def h2af(uc,a,sz,_):
    sp=E.ireg('ESP'); o=E.ireg('EAX')
    CAP.append(dict(t=struct.unpack('<d',mem(sp+8,8))[0],o=o,pre=mem(o,0x100)))
E.mu.hook_add(UC_HOOK_CODE,h2af,begin=0x2af00,end=0x2af00)

FN={0x3aa50:'mul',0x3ab20:'rx',0x3abc0:'ry',0x3ac60:'rz',0x3ad80:'trans',0x3ad00:'scale?',0x3b090:'b090',0x3b170:'b170',0x315f0:'x315f0',0x3aae0:'mulassign'}
PEND={}; LOG=[]
def hfn(uc,a,sz,_):
    sp=E.ireg('ESP'); ret=u32(sp)
    PEND[ret]=(FN[a],E.ireg('ESI'),E.ireg('EAX'),E.ireg('EDX'),mem(sp+4,0x44),E.ireg('ECX'))
def hret(uc,a,sz,_):
    if a in PEND:
        n,esi,eax,edx,args,ecx=PEND.pop(a)
        LOG.append((n,esi,eax,edx,args,mem(esi,64),b'',E.ireg('ESI'),E.ireg('EAX')))
import re as _re
_L=open(os.environ.get('DIS',os.path.expanduser('~/tmp/claude/claude-1000/-home-gautier-SynologyDrive-code-current-demoports/ee2a8b14-2a08-455b-b04f-849a9a37efa6/scratchpad/d2af.txt'))).read().splitlines()
for _i,_l in enumerate(_L):
    _m=_re.search(r'call\s+0x([0-9a-f]+)',_l)
    if _m and int(_m.group(1),16) in FN:
        _nx=int(_L[_i+1].split(':')[0].strip(),16); E.mu.hook_add(UC_HOOK_CODE,hret,begin=_nx,end=_nx)
for a in FN: E.mu.hook_add(UC_HOOK_CODE,hfn,begin=a,end=a)
S36=[]
def h36(uc,a,sz,_):
    sp=E.ireg('ESP'); S36.append((a,E.ireg('EAX'),E.ireg('EDX'),mem(sp+4,0x44)))
for a in (0x36250,0x366d0,0x36650,0x2fe70): E.mu.hook_add(UC_HOOK_CODE,h36,begin=a,end=a)

MESHD={}; MI=[]
def h31690(uc,a,sz,_):
    if not MI: MI.append(mem(E.ireg('EBX'),64))
E.mu.hook_add(UC_HOOK_CODE,h31690,begin=0x348ae,end=0x348ae)
def dump_mesh(t):
    if not MESH or len(CAP)==0: return
    o=MESH[-1]; nf=u32(o+0x34)
    if nf!=3200: return
    fa=u32(o+0x38); nv=u32(o+0x24); va=u32(o+0x28)
    ptr={u32(va+4*i):i for i in range(nv)}

    verts=b''.join(mem(u32(va+4*i),12) for i in range(nv))
    fi=[];nrm=[];idx=[];fl=[]
    for k in range(nf):
        f_=u32(fa+4*k); n=u32(f_+0xc); vp=u32(f_+0x10)
        fi.append([ptr[u32(vp+4*i)] for i in range(n)]); nrm.append(mem(f_+0x14,12)); idx.append(u32(f_+0x58)); fl.append(mem(f_+0x30,1)[0])
    mat=u32(u32(fa)+0x38)
    MESHD[round(t,3)]=dict(o=o,verts=verts,fi=fi if not MESHD else None,nrm=b''.join(nrm),idx=bytes(i&255 for i in idx),fl=bytes(fl),mat=mem(mat+0xc,1024),nodem=mem(o+0xd0,64),a=CAP[-1]['pre'],CAPlen=len(CAP))
t=T0; t0=time.time()
# first call returns immediately (hook fires at the start address): step once
while t<=T1+1e-9:
    feed(t)
    E.mu.mem_write(TIME,struct.pack('<d',t)); E.mu.mem_write(PAUSE,b'\x01')
    hit[0]=0
    # execute one full iteration: leave LOOP, come back
    skip[0]=1
    try: E.mu.emu_start(E.ireg('EIP'),0,count=int(os.environ.get('CNT','400000000')))
    except UcError as e: print('ERR',e,hex(E.ireg('EIP'))); break
    dump_mesh(t)
    cp=u32(0x10c800); print('cur part',hex(cp),'idx',(cp-0x10c790)//4,'flags',[hex(x) for x in bytes(E.mu.mem_read(u32(cp)+0xc,2))])
    pass; print('t=%.3f  eip=%x  (%.0fs host)'%(t,E.ireg('EIP'),time.time()-t0),flush=True)
    t+=STEP



import pickle; pickle.dump((CAP,LOG,S36,MESHD,MI),open(OUT+'/cap.pkl','wb')); print(len(CAP),'captured')
