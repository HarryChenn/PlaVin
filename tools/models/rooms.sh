#!/bin/sh
# 烤好的房间搬进网站：sh tools/models/rooms.sh 烘焙目录 [房间…]（目录里每套一个文件夹，packed.glb 由 pack.mjs 压好；不写房间就是全部七套）
set -e; from=$1; shift; [ $# -gt 0 ] || set -- oak walnut white night brick tatami pastel
cd "$(dirname "$0")/../../src/models"; for t; do cp "$from/$t/packed.glb" "room-$t.glb"; for k in day lamp floor; do cp "$from/$t/room-$k.webp" "room-$t-$k.webp"; done; done
node -e 'const fs=require("fs"),o=JSON.parse(fs.readFileSync("rooms.json")),[d,...l]=process.argv.slice(1);for(const t of l)o[t]=JSON.parse(fs.readFileSync(d+"/"+t+"/room.json"));fs.writeFileSync("rooms.json",JSON.stringify(o)+"\n")' "$from" "$@"
