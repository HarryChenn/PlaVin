package main

import (
	"bufio"
	"bytes"
	"fmt"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type style struct{ id, n int }
type styled struct {
	n int
	l []style
}

// 每张专辑是什么风格（City Pop、Shoegaze）：一半以上的黑胶版本这么写就算，写得多的在前。写到 styles.tsv：编号（没归到专辑的是 r 加发行号）、风格|风格
func tagged(file, dir string) {
	t0 := time.Now()
	var mu sync.Mutex
	ids, names, all := map[string]int{}, []string{}, map[string]*styled{}
	each(file, func(r []byte) {
		f := in(r, "formats")
		if !bytes.Contains(f, []byte(`name="Vinyl"`)) && !bytes.Contains(f, []byte(`name="Shellac"`)) {
			return
		}
		l := list(in(r, "styles"), "style")
		k := string(in(r, "master_id"))
		if n, _ := strconv.Atoi(k); n == 0 {
			k = "r" + attrOf(r[:bytes.IndexByte(r, '>')+1], "id")
		}
		mu.Lock()
		defer mu.Unlock()
		a := all[k]
		if a == nil {
			a = &styled{}
			all[k] = a
		}
		a.n++
	next:
		for _, x := range l {
			i, ok := ids[x]
			if !ok {
				i = len(names)
				ids[x] = i
				names = append(names, x)
			}
			for j := range a.l {
				if a.l[j].id == i {
					a.l[j].n++
					continue next
				}
			}
			a.l = append(a.l, style{i, 1})
		}
	})
	o, err := os.Create(dir + "/styles.tsv")
	check(err)
	w, n := bufio.NewWriterSize(o, 1<<20), 0
	for k, a := range all {
		sort.SliceStable(a.l, func(i, j int) bool { return a.l[i].n > a.l[j].n })
		var s []string
		for _, x := range a.l {
			if x.n*2 >= a.n {
				s = append(s, names[x.id])
			}
		}
		if len(s) > 0 {
			fmt.Fprintf(w, "%s\t%s\n", k, strings.Join(s, "|"))
			n++
		}
	}
	check(w.Flush())
	check(o.Close())
	fmt.Printf("%.0f 秒，%d 种风格，%d 张里 %d 张写了\n", time.Since(t0).Seconds(), len(names), len(all), n)
}
