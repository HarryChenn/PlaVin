package main

import (
	"bufio"
	"bytes"
	"fmt"
	"os"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// 条码的最后一位是前面算出来的
func lastDigit(d string) byte {
	n := 0
	for i := range d {
		k := int(d[len(d)-1-i] - '0')
		if i%2 == 0 {
			k *= 3
		}
		n += k
	}
	return byte('0' + (10-n%10)%10)
}

// 登记的条码什么写法都有（“0 7464-38935-1 0”“7464389351”），收成 13 位：美国的 12 位前面补 0，八十年代没印头尾两位的补上。对不上最后一位的不要
func bar(s string) string {
	d := strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		if r == ' ' || r == '-' || r == '.' || r == '·' || r == '–' || r == '>' || r == '<' || r == '|' {
			return -1
		}
		return 'x'
	}, s)
	if strings.Contains(d, "x") {
		return ""
	}
	if len(d) == 14 && d[0] == '0' {
		d = d[1:]
	}
	switch len(d) {
	case 10:
		d = "0" + d
		fallthrough
	case 11:
		d = "0" + d
		return d + string(lastDigit(d))
	case 12:
		d = "0" + d
	}
	if len(d) != 13 || strings.Trim(d, d[:1]) == "" || lastDigit(d[:12]) != d[12] {
		return ""
	}
	return d
}

// 一个版本登记的条码
func barsOf(r []byte) (out []string) {
	b := in(r, "identifiers")
	for {
		i := bytes.Index(b, []byte("<identifier "))
		if i < 0 {
			return
		}
		b = b[i:]
		e := bytes.IndexByte(b, '>')
		if e < 0 {
			return
		}
		if attrOf(b[:e+1], "type") == "Barcode" {
			if c := bar(attrOf(b[:e+1], "value")); c != "" && !contains(out, c) {
				out = append(out, c)
			}
		}
		b = b[e:]
	}
}

func contains(l []string, s string) bool {
	for _, x := range l {
		if x == s {
			return true
		}
	}
	return false
}

// 每个黑胶版本的条码，写到 bars.tsv：专辑编号（没归到专辑的是 r 加发行号）、发行号、条码。给 tools/pack-bars.mjs 做索引
func barred(file, dir string) {
	t0 := time.Now()
	o, err := os.Create(dir + "/bars.tsv")
	check(err)
	w := bufio.NewWriterSize(o, 1<<20)
	var mu sync.Mutex
	var seen, wrote, codes atomic.Int64
	each(file, func(r []byte) {
		f := in(r, "formats")
		if !bytes.Contains(f, []byte(`name="Vinyl"`)) && !bytes.Contains(f, []byte(`name="Shellac"`)) {
			return
		}
		seen.Add(1)
		l := barsOf(r)
		if len(l) == 0 {
			return
		}
		wrote.Add(1)
		codes.Add(int64(len(l)))
		id := attrOf(r[:bytes.IndexByte(r, '>')+1], "id")
		k := string(in(r, "master_id"))
		if n, _ := strconv.Atoi(k); n == 0 {
			k = "r" + id
		}
		mu.Lock()
		for _, c := range l {
			fmt.Fprintf(w, "%s\t%s\t%s\n", k, id, c)
		}
		mu.Unlock()
	})
	check(w.Flush())
	check(o.Close())
	fmt.Printf("%.0f 秒，%d 版里 %d 版登记了条码，共 %d 个\n", time.Since(t0).Seconds(), seen.Load(), wrote.Load(), codes.Load())
}
