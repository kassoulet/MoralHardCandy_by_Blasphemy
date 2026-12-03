"""mksnap.py SNAP OUTPREFIX : boot snapshot (snap.py/gold.py format: SNAP.mem zlib RAM 0..0x6000000 + SNAP.st) -> OUT.json (regs, page list, x87 CW) + OUT.bin (non-zero 4 KiB pages)
+ OUT.flat (first 2 MB, for the recompiler's switch tables) + OUT.code.dis (objdump of 0x1000..0x90000)."""
import sys,zlib,pickle,json,subprocess
S,O=sys.argv[1:3]
m=zlib.decompress(open(S+'.mem','rb').read()); st=pickle.load(open(S+'.st','rb'))
pages=[p for p in range(0,len(m),4096) if any(m[p:p+4096])]
g=st['gdt'][0x860:0x868]; lim=g[0]|g[1]<<8|((g[6]&15)<<16); dsl=(lim<<12|0xfff) if g[6]>>7 else lim   # DS limit (int21/4A heap growth, lsl)
json.dump({'regs':st['regs'],'pages':pages,'cw':st.get('fpu',{}).get('cw',0),'dsl':dsl},open(O+'.json','w'))
open(O+'.bin','wb').write(b''.join(m[p:p+4096] for p in pages))
open(O+'.flat','wb').write(m[:0x200000])
open(O+'.code','wb').write(m[0x1000:0x90000])
open(O+'.code.dis','w').write(subprocess.run(['objdump','-D','-b','binary','-mi386','-Mintel','--adjust-vma=0x1000',O+'.code'],capture_output=True,text=True).stdout)
print(len(pages),'pages')
