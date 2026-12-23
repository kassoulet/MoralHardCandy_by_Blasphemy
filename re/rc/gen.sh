#!/bin/sh
# re/rc/gen.sh : recompile the code of CANDYD.EXE (0x1000-0x90000) -> js/mhc.gen.mjs.  needs $SNAPP.flat / $SNAPP.code.dis (mksnap.py; default ~/tmp/claude/mhc-agent/s/boot)
cd "$(dirname "$0")" || exit 1
SNAPP=${SNAPP:-$HOME/tmp/claude/mhc-agent/s/boot}
export CLO=1000 CHI=90000
ENTRIES=${ENTRIES:-$(cat entries.txt)}
export ENTRIES
python3 mk_fix.py $SNAPP.flat $SNAPP.code.dis code.fix >/dev/null
FLAT=$SNAPP.flat PATCHES="1dca7=R.H.frame();@@1d490=R.H.wait();@@54d51=R.H.surf();@@$(cat patches.txt | tr -d '\n' )${EXTRAP}" RANGE=1000-90000 NATIVES="$(cat natives.env)" python3 x86js.py ${OUT:-js/mhc.gen.mjs} $SNAPP.code.dis code.fix -- 1dca7 1d800 ${ENTRIES} | grep -v '^called'
