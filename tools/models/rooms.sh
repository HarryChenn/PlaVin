#!/bin/sh
# 烤好的房间搬进网站：sh tools/models/rooms.sh 烘焙目录（里面每套一个文件夹，packed.glb 由 pack.mjs 压好）
set -e; cd "$(dirname "$0")/../../src/models"; for t in oak walnut white night; do cp "$1/$t/packed.glb" "room-$t.glb"; for k in day lamp floor; do cp "$1/$t/room-$k.webp" "room-$t-$k.webp"; done; done
node -e 'const fs=require("fs"),o={};for(const t of ["oak","walnut","white","night"])o[t]=JSON.parse(fs.readFileSync(process.argv[1]+"/"+t+"/room.json"));fs.writeFileSync("rooms.json",JSON.stringify(o)+"\n")' "$1"
