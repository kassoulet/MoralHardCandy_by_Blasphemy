#!/bin/sh
# iter.sh GOLD K0 N : regenerate and run; each "ind to non-function 0xADDR" is appended to entries.txt and retried (MAXIT times)
cd "$(dirname "$0")"; for i in $(seq 1 ${MAXIT:-40}); do ./gen.sh >/dev/null 2>&1; out=$(node chk.mjs $1 $2 $3 2>&1); echo "$out" | grep -v '^ *at ' | tail -3
 a=$(echo "$out" | sed -n 's/.*ind to non-function 0x\([0-9a-f]*\).*/\1/p' | head -1); [ -z "$a" ] && break; echo " $a" >> entries.txt; tr '\n' ' ' < entries.txt > e2; mv e2 entries.txt; done
