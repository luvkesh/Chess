#!/bin/bash
# Builds a finished room from its description, rooms/ROOM.js:   tools/room/build.sh ROOM [quick]
#   layout.js   the shapes, each with its place in the light picture (seconds)
#   bake.cpp    the light on them: some minutes, or a rough one in 15 s with `quick`
#   write.py    the pack, meshes/room-ROOM.bin, and the page that shows it
#   env.js      what its metal, glass and polish reflect, taken in the game itself; then the pack again
#   card.js     the picture for its card in the Collection (not with `quick`)
# ROOMS (/tmp/room unless set) holds a work folder for each room, and beside them the pictures and parts
# the rooms are made of (README.md says which program makes which).
set -e
here=$(cd "$(dirname "$0")" && pwd); app=$(cd "$here/../.." && pwd); room=$1; work=${ROOMS:-/tmp/room}/$room; mkdir -p "$work"
tool=${ROOMS:-/tmp/room}/bake
[ "$tool" -nt "$here/bake.cpp" ] && [ "$tool" -nt "$here/trace.h" ] || g++ -O3 -march=native -fopenmp -o "$tool" "$here/bake.cpp"
node "$here/layout.js" "$room" "$work" 1536
if [ "$2" = quick ]; then "$tool" "$work" 1536 6 25; else "$tool" "$work" 1536 49 144; fi
pack() { python3 "$here/write.py" "$work" "$app/meshes/room-$room.bin"; python3 "$app/build.py" > "$work/build.log"; }
pack; node "$here/env.js" "$room" "$work"; pack
[ "$2" = quick ] || { node "$here/card.js" "$room"; python3 "$app/build.py" > "$work/build.log"; }
