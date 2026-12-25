#!/bin/bash
# tools/portloop.sh RCLOOP [n n ..]: what the player shows (loop schedule, 25 fps) vs the recompile's loop-schedule frames, every frame of the given parts (1-14, default all).
# Since Session 32 all parts run on the music rows as in web/main.js (tools/portparts.mjs); the same at 50 fps: node tools/portrate.mjs 50 REF.
cd "$(dirname "$0")/.." && exec node tools/portrate.mjs 25 "$@"
