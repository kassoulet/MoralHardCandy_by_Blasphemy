#!/usr/bin/env python3
"""goldloop.py STATES RCLOOP OUT JOBS A-B,A-B,.. : the original under Unicorn on the loop schedule (golden/rows_loops.json), compared with the recompile, in parallel segments.
STATES = re/rc/loopstates.mjs output (recompile state before every 100th frame), RCLOOP = tools/rcframes.mjs frames on the loop schedule. Each segment A-B (B excluded, both with a
state) is one re/gold.py process: it starts from state A, compares every frame A..B-1 with RCLOOP and, at the end, the whole guest memory + registers with state B. If every
segment is equal and also ends in the state the next one starts from, the segments are one uninterrupted run. Results: OUT/results.jsonl (segments already there are skipped).
Creating OUT/stop stops before the next segment. Run under tools/capped.sh with ~/venv/bin/python; measured use about 0.4 GB per job."""
import os,re,subprocess,sys,time,json
from concurrent.futures import ThreadPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); ST,RC,OUT,J=sys.argv[1:4]+[int(sys.argv[4])]
os.makedirs(OUT,exist_ok=True); RES=OUT+'/results.jsonl'
done={tuple(json.loads(l)['seg']) for l in open(RES)} if os.path.exists(RES) else set()
segs=[tuple(map(int,s.split('-'))) for s in sys.argv[5].split(',')]
def run(s):
    a,b=s
    if s in done or os.path.exists(OUT+'/stop'): return
    while not os.path.exists('%s/st%d.json'%(ST,b)): time.sleep(2)    # loopstates.mjs may still be running
    t=time.time(); env=dict(os.environ,ROWS=HERE+'/golden/rows_loops.json',REFRC=RC,ENDJS='%s/st%d'%(ST,b))
    if a: env['CKJS']='%s/st%d'%(ST,a)          # segment 0 starts from the boot snapshot itself
    o=subprocess.run([sys.executable,HERE+'/gold.py','%s/s%d'%(OUT,a),str(b)],env=env,capture_output=True,text=True); x=o.stdout+o.stderr
    open('%s/s%d.log'%(OUT,a),'w').write(x)
    m=re.search(r'CMP same (\d+) differ (\d+)',x); e=re.search(r'^END .*$',x,re.M)
    r=dict(seg=s,same=int(m[1]) if m else None,differ=int(m[2]) if m else None,end=e[0] if e else 'NO END STATE',secs=round(time.time()-t)); print(json.dumps(r),flush=True)
    open(RES,'a').write(json.dumps(r)+'\n')
with ThreadPoolExecutor(J) as p: list(p.map(run,segs))
