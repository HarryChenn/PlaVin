package main

import (
	"bufio"
	"bytes"
	"compress/gzip"
	"fmt"
	"io"
	"os"
	"strconv"
)

// 流派、风格在 GENRES 里的位置，一位一个
func bitsOf(b []byte) (n int) {
	for _, g := range list(in(b, "genres"), "genre") {
		for i, x := range genres {
			if x == g {
				n |= 1 << i
			}
		}
	}
	for _, g := range list(in(b, "styles"), "style") {
		if i, ok := styles[g]; ok {
			n |= 1 << i
		}
	}
	return
}

// 每张专辑自己的年份和流派（…_masters.xml.gz），写进 masters.tsv。把各个版本标的合起来不行：有一版标错，整张都跟着沾上；CD 版的年份也不是专辑的年份
func masters(file, dir string) {
	f, err := os.Open(file)
	check(err)
	defer f.Close()
	z, err := gzip.NewReader(bufio.NewReaderSize(f, 1<<22))
	check(err)
	o, err := os.Create(dir + "/masters.tsv")
	check(err)
	r, w, n, end := bufio.NewReaderSize(z, 1<<22), bufio.NewWriterSize(o, 1<<20), 0, []byte("</master>")
	var buf []byte
	for {
		b, err := r.ReadSlice('>')
		buf = append(buf, b...)
		if err == io.EOF {
			break
		}
		if err != nil && err != bufio.ErrBufferFull {
			panic(err)
		}
		if !bytes.HasSuffix(buf, end) {
			continue
		}
		if l := master(buf); l != "" {
			w.WriteString(l)
			n++
		}
		buf = buf[:0]
	}
	check(w.Flush())
	check(o.Close())
	fmt.Println("专辑", n)
}

// 一张专辑一行：编号、年份、流派
func master(b []byte) string {
	i := bytes.Index(b, []byte("<master "))
	if i < 0 {
		return ""
	}
	y, _ := strconv.Atoi(text(in(b, "year")))
	if id := attrOf(b[i:], "id"); id != "" {
		return fmt.Sprintf("%s\t%d\t%d\n", id, y, bitsOf(b))
	}
	return ""
}
