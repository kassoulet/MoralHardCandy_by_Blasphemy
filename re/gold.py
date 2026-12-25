#!/usr/bin/env python3
"""gold.py OUT NFRAMES : flip-locked golden of CANDYD.EXE for the whole-program recompile (re/rc).
Schedule (the recompile's core.mjs does exactly the same): start from the boot snapshot (golden/boot.mem/.st, snap.py: main loop 0x1dca7 after loading),
for frame k = 0,1,..: t = k*0.04 (25 fps), feed the music rows with time <= t into the MIDAS event ring and run 0x1d800 (harness.py's feed(), chunks of 128),
write t to the demo clock [0x10c7e8] with the pause flag [0x10c7f0] set, run one main-loop iteration (0x1dca7 -> 0x1dca7), the wait loop 0x1d490 being
released by bumping [0x10c7f8]. Output OUT/frames.zl = records u32 len + zlib(512x256x4 surface bytes, B G R X) and OUT/ev.jsonl ([k, t, part index, surface buf]).
env CKOUT=dir:K1,K2,.. (full checkpoints after frame K), CKIN=file (resume after that frame), K1=last frame.
ROWS=file: another music schedule (default golden/rows.json; golden/rows_loops.json = the loop schedule the player follows). REFRC=dir: compare each frame with
dir/k<k>.bgrx.z (tools/rcframes.mjs) and keep only OUT/ev.jsonl + OUT/bad_<k>.bgrx.z of the differing ones. ENDJS=prefix (re/rc/loopstates.mjs): after the last frame
compare the whole guest memory and the CPU registers with that recompile state. The segments are driven by re/goldloop.py.  Run with ~/venv/bin/python (unicorn), not -I."""
import sys,os,pickle,zlib,struct,time,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('MHC_MEM',os.path.expanduser('~/tmp/claude/mhc-agent/boot.raw'))   # any image with the GDT at 0x1bf10 (boot.mem inflated); overwritten below
import emucore as E
from unicorn import *
from unicorn.x86_const import *
HERE=os.path.dirname(os.path.abspath(__file__))
OUT,NF=sys.argv[1],int(sys.argv[2]); os.makedirs(OUT,exist_ok=True)
SNAP=os.environ.get('SNAP',HERE+'/golden/boot')
st=pickle.load(open(SNAP+'.st','rb'))
mem=zlib.decompress(open(SNAP+'.mem','rb').read()); E.mu.mem_write(0,mem); del mem
E.mu.mem_write(E.GDT,st['gdt']); E.mu.mem_write(E.LDT,st['ldt'])
E.files.clear(); E.files.update({k:list(v) for k,v in st['files'].items()}); E.nextfd[0]=st['nextfd']; E.vectors.update(st['vectors'])
E.arena_ptr[0]=st['arena']; E.dosptr[0]=st['dosptr']; E.nextsel[0]=st['nextsel']; E.curmode[0]=st['curmode']; E.clk[0]=st['clk']; E.ports.update(st['ports'])
for r,v in st['regs'].items(): E.mu.reg_write(E.R(r),v)
FPR=[UC_X86_REG_FP0+i for i in range(8)]
if 'fpu' in st and not os.environ.get('NOFPU'):   # x87 state at the main loop of the boot run (CW 0x127f, set by Watcom's __init_8087); harness.py did not restore it (CW 0)
    f=st['fpu']; E.mu.reg_write(UC_X86_REG_FPCW,f['cw']); E.mu.reg_write(UC_X86_REG_FPTAG,f['tag'])
    for rr,v in zip(FPR,f['fp']): E.mu.reg_write(rr,v)
    E.mu.reg_write(UC_X86_REG_FPSW,f['sw'])
LOOP=0x1dca7; TIME=0x10c7e8; PAUSE=0x10c7f0; SENT=0x1dcb1
ROWS=json.load(open(os.environ.get('ROWS',HERE+'/golden/rows.json')))['rows']
def u32(a): return struct.unpack('<I',bytes(E.mu.mem_read(a,4)))[0]
S={'fed':0,'mode':'loop','skip':0,'k':0,'surf':None}
def at_loop(uc,a,sz,_):
    if S['skip']: S['skip']=0; return
    uc.emu_stop()
E.mu.hook_add(UC_HOOK_CODE,at_loop,begin=LOOP,end=LOOP)
def at_sent(uc,a,sz,_):
    if S['mode']=='ev': uc.emu_stop()
E.mu.hook_add(UC_HOOK_CODE,at_sent,begin=SENT,end=SENT)
def at_wait(uc,a,sz,_): uc.mem_write(0x10c7f8,struct.pack('<I',(u32(0x10c7f4)+1)&0xffffffff))
E.mu.hook_add(UC_HOOK_CODE,at_wait,begin=0x1d490,end=0x1d490)
def hb(uc,a,sz,_):
    d=E.ireg('EBP'); S['surf']=(u32(d),u32(d+4),u32(d+8),u32(d+16))
E.mu.hook_add(UC_HOOK_CODE,hb,begin=0x54d51,end=0x54d51)
def feed(t):
    todo=[r for r in ROWS[S['fed']:] if r[2]<=t]
    for i in range(0,len(todo),128):
        for od,row,rt,_,_ in todo[i:i+128]:
            idx=u32(0x10d0ac); a=0x10c8ac+8*(idx&0xff)
            E.mu.mem_write(a,struct.pack('<II',(od<<8)|row,(int(rt*1000)+u32(0x10d0b4))&0xffffffff)); E.mu.mem_write(0x10d0ac,struct.pack('<I',(idx+1)&0xffffffff))
        E.mu.mem_write(0x112a60,struct.pack('<I',500)); E.mu.mem_write(0x112a68,struct.pack('<I',1193181))
        esp=E.ireg('ESP')-4; E.mu.mem_write(esp,struct.pack('<I',SENT)); E.mu.reg_write(E.R('ESP'),esp)
        S['mode']='ev'; E.mu.emu_start(0x1d800,0,count=100_000_000); S['mode']='loop'
        assert E.ireg('EIP')==SENT and E.ireg('ESP')==esp+4, (hex(E.ireg('EIP')),hex(E.ireg('ESP')),hex(esp))
        E.mu.reg_write(E.R('EIP'),LOOP)
    S['fed']+=len(todo)
REGS=('EAX','EBX','ECX','EDX','ESI','EDI','EBP','ESP','EIP','EFLAGS')
def save_ck(path):
    fpu={'fp':[E.mu.reg_read(r) for r in FPR],'cw':E.mu.reg_read(UC_X86_REG_FPCW),'sw':E.mu.reg_read(UC_X86_REG_FPSW),'tag':E.mu.reg_read(UC_X86_REG_FPTAG)}
    d=dict(regs={r:E.ireg(r) for r in REGS},fpu=fpu,S=dict(S),k=S['k'],emu=dict(files={k:list(v) for k,v in E.files.items()},nextfd=E.nextfd[0],clk=E.clk[0],arena=E.arena_ptr[0],dosptr=E.dosptr[0]))
    pickle.dump((d,zlib.compress(bytes(E.mu.mem_read(0,0x6000000)),1)),open(path,'wb')); print('CK',path,flush=True)
if os.environ.get('CKIN'):
    d,m=pickle.load(open(os.environ['CKIN'],'rb')); E.mu.mem_write(0,zlib.decompress(m))
    for r,v in d['regs'].items(): E.mu.reg_write(E.R(r),v)
    f=d['fpu']; E.mu.reg_write(UC_X86_REG_FPCW,f['cw']); E.mu.reg_write(UC_X86_REG_FPTAG,f['tag'])
    for rr,v in zip(FPR,f['fp']): E.mu.reg_write(rr,v)
    E.mu.reg_write(UC_X86_REG_FPSW,f['sw']); S.update(d['S']); S['k']=d['k']+1
    E.files.clear(); E.files.update(d['emu']['files']); E.clk[0]=d['emu']['clk']
if os.environ.get('CKJS'):   # CKJS=prefix (re/rc/tojs_ck.mjs): start at frame K from the recompile's state (parallel golden segments; see NOTES)
    j=json.load(open(os.environ['CKJS']+'.json')); E.mu.mem_write(0,zlib.decompress(open(os.environ['CKJS']+'.mem','rb').read()))
    rg=j['regs']
    for r in ('eax','ecx','edx','ebx','esp','ebp','esi','edi'): E.mu.reg_write(E.R(r.upper()),rg[r]&0xffffffff)
    E.mu.reg_write(E.R('EIP'),LOOP)
    assert j['sp']==8, 'x87 stack not empty at the frame boundary'
    E.mu.reg_write(UC_X86_REG_FPCW,j['cw']); E.mu.reg_write(UC_X86_REG_FPTAG,0xffff); E.mu.reg_write(UC_X86_REG_FPSW,(j['top']&7)<<11)
    S['fed']=j['fed']; S['surf']=tuple(x&0xffffffff for x in j['surf']); S['k']=j['k']
print('start k',S['k'],'FPCW %x FPSW %x FPTAG %x'%(E.mu.reg_read(UC_X86_REG_FPCW),E.mu.reg_read(UC_X86_REG_FPSW),E.mu.reg_read(UC_X86_REG_FPTAG)),flush=True)
if os.environ.get('IND'):   # IND=file: collect the targets of indirect calls (block after a block ending in call r/m) for re/rc/entries.txt
    import re as _re
    ends=set()
    for l in open(os.environ.get('DIS',os.path.expanduser('~/tmp/claude/mhc-agent/s/boot.code.dis'))):
        p_=l.rstrip('\n').split('\t')
        if len(p_)>=3 and _re.match(r'\s*[0-9a-f]+:',p_[0]) and p_[2].startswith('call') and not _re.match(r'call\s+0x[0-9a-f]+$',p_[2].strip()):
            ends.add(int(p_[0].strip().rstrip(':'),16)+len(bytes.fromhex(p_[1].strip().replace(' ',''))))
    IT=set(); last=[0]
    def blk(uc,a,sz,_):
        if last[0] in ends: IT.add(a)
        last[0]=a+sz
    E.mu.hook_add(UC_HOOK_BLOCK,blk)
    import atexit; atexit.register(lambda: open(os.environ['IND'],'w').write(' '.join('%x'%x for x in sorted(IT))+'\n'))
STEP=float(os.environ.get('STEP','0.04'))
CKO=os.environ.get('CKOUT'); CKD,CKK=(CKO.split(':')[0],{int(x) for x in CKO.split(':')[1].split(',')}) if CKO else (None,set())
mode='ab' if os.environ.get('CKIN') else 'wb'
REFRC=os.environ.get('REFRC'); same=0; differ=[]
fb=None if REFRC else open(OUT+'/frames.zl',mode); evf=open(OUT+'/ev.jsonl',mode[0]); t0=time.time()
while S['k']<NF:
    k=S['k']; t=k*STEP
    feed(t)
    E.mu.mem_write(TIME,struct.pack('<d',t)); E.mu.mem_write(PAUSE,b'\x01')
    S['skip']=1
    try: E.mu.emu_start(E.ireg('EIP'),0,count=2_000_000_000)
    except UcError as e: print('ERR',e,hex(E.ireg('EIP')),'at frame',k,flush=True); break
    if E.ireg('EIP')!=LOOP: print('not at loop',hex(E.ireg('EIP')),'frame',k,flush=True); break
    w,h,p,buf=S['surf']; raw=b''.join(bytes(E.mu.mem_read(buf+y*p,w*4)) for y in range(h))
    if REFRC:
        if raw==zlib.decompress(open('%s/k%05d.bgrx.z'%(REFRC,k),'rb').read()): same+=1
        else: differ.append(k); open('%s/bad_%05d.bgrx.z'%(OUT,k),'wb').write(zlib.compress(raw,1))
    else: z=zlib.compress(raw,6); fb.write(struct.pack('<I',len(z))+z); fb.flush()
    cp=u32(0x10c800); evf.write(json.dumps([k,t,(cp-0x10c790)//4,buf,E.mu.reg_read(UC_X86_REG_FPCW)])+'\n'); evf.flush()
    if k%100==0: print('frame',k,'t=%.2f part %d  %.0fs'%(t,(cp-0x10c790)//4,time.time()-t0),flush=True)
    if k in CKK: save_ck('%s/ck%d.pkl'%(CKD,k))
    S['k']+=1
if REFRC: print('CMP same %d differ %d %s'%(same,len(differ),differ),flush=True)
if os.environ.get('ENDJS') and S['k']==NF:
    j=json.load(open(os.environ['ENDJS']+'.json')); m=zlib.decompress(open(os.environ['ENDJS']+'.mem','rb').read()); nd=0; first=[]
    for a in range(0,len(m),1<<20):
        g=bytes(E.mu.mem_read(a,min(1<<20,len(m)-a))); r=m[a:a+(1<<20)]
        if g!=r: d=[i for i in range(len(r)) if g[i]!=r[i]]; nd+=len(d); first+=[hex(a+i) for i in d[:8]]
    rg=[r for r in ('eax','ecx','edx','ebx','esp','ebp','esi','edi') if E.ireg(r.upper())!=j['regs'][r]&0xffffffff]
    print('END mem 0..%x differing bytes %d %s regs differing %s fed %s cw %s sp-empty %s'%(len(m),nd,first[:16],rg,S['fed']==j['fed'],E.mu.reg_read(UC_X86_REG_FPCW)==j['cw'],E.mu.reg_read(UC_X86_REG_FPTAG)==0xffff),flush=True)
print('FRAMES',S['k'],flush=True)
