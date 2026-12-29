#!/bin/sh
# 把压缩程序编成网页和 Node 都能用的 wasm（要 clang 和 lld）；改了 cm.c 才用重跑，跑完要用 tools/press.mjs 重压整包
cd "$(dirname "$0")" && clang --target=wasm32 -O3 -mbulk-memory -nostdlib -Wno-everything -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536 -o ../../src/cd/press.wasm cm.c && ls -l ../../src/cd/press.wasm
