#!/bin/sh
# iter2.sh N : run the recompile up to frame N past the golden (RUN=1) from the latest checkpoint in $CKD; each "ind to non-function 0xADDR" is appended
# to entries.txt, the code regenerated and the run restarted from the latest checkpoint (new entries do not change the code that already ran).
cd "$(dirname "$0")"; CKD=${CKD:-$HOME/tmp/claude/mhc-agent/itck}; mkdir -p $CKD
for i in $(seq 1 ${MAXIT:-40}); do ./gen.sh >/dev/null 2>&1
 k0=$(ls $CKD/ck 2>/dev/null | sed 's/ck_\(.*\).bin/\1/' | sort -n | tail -1); k0=${k0:-0}
 out=$(RUN=1 CKSAVE=$CKD CKDIR=$CKD node chk.mjs ${GOLD:-$HOME/tmp/claude/mhc-agent/g1} $k0 $(($1-k0)) 2>&1); echo "from $k0: $(echo "$out" | grep -v '^ *at ' | tail -2 | tr '\n' ' ')"
 a=$(echo "$out" | sed -n 's/.*ind to non-function 0x\([0-9a-f]*\).*/\1/p' | head -1); [ -z "$a" ] && break; echo " $a" >> entries.txt; tr '\n' ' ' < entries.txt > e2; mv e2 entries.txt; done
