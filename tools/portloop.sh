#!/bin/bash
# tools/portloop.sh RCLOOP [i i ..]: what the player shows (loop schedule) vs the recompile's loop-schedule frames, every frame of the given parts (index 0-13, default all):
# the parts re-based on the loop rows with SCHED=i, the others at loop-free frame K - shift, as web/main.js does.
cd "$(dirname "$0")/.."; RC=$1; shift; names=(part0 te2rb part3 part4 part5 part6 part7 part8 part9 part10 part11 part12 part13 part14)
for i in ${@:-0 1 2 3 4 5 6 7 8 9 10 11 12 13}; do
  read K0 K1 sh < <(node -p "const p=JSON.parse(require('fs').readFileSync('web/assets/parts.json')).parts[$i];[p.K0,p.K1,p.shift].join(' ')")
  case " 1 2 4 7 8 9 10 12 13 " in *" $i "*) SCHED=$i node tools/portvsrc.mjs $RC ${names[$i]} $K0 $K1;; *) SHIFT=$sh node tools/portvsrc.mjs $RC ${names[$i]} $((K0-sh)) $((K1-sh));; esac
done
