#!/bin/sh
# 在仓库根目录跑：sh tools/dump/run.sh …releases.xml.gz 工作目录 [masters|styles|barcodes|…] [cd]。go run 不收 *_test.go，先挑出来
exec go run $(ls tools/dump/*.go | grep -v _test.go) "$@"
