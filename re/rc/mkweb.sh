#!/bin/sh
# mkweb.sh CKDIR : copy the recompile + data the web player needs into ../oracle/recompile (it was web/recompile/ until the Session 28 cut-over).  CKDIR = output of mkck.mjs (ck.json, ck/), turned into deltas by mkdelta.mjs.
# needs $SNAPP.json/.bin (mksnap.py, default ~/tmp/claude/mhc-agent/s/boot) and js/mhc.gen.mjs (gen.sh)
cd "$(dirname "$0")" || exit 1; W=../oracle/recompile; SNAPP=${SNAPP:-$HOME/tmp/claude/mhc-agent/s/boot}; rm -rf $W; mkdir -p $W
cp core.mjs worker.js js/x86rt.mjs js/libm.mjs js/mhc.gen.mjs $W/
cp ../golden/rows.json $W/rows.json
node mkdelta.mjs $1 $W
cp $SNAPP.json $W/snap.json
python3 -c "import zlib,sys;d=open(sys.argv[1],'rb').read();c=zlib.compressobj(9,zlib.DEFLATED,-15);open(sys.argv[2],'wb').write(c.compress(d)+c.flush())" $SNAPP.bin $W/snap.bin.z
du -sh $W
