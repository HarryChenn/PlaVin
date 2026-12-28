package main

import (
	"bufio"
	"bytes"
	"fmt"
	"os"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const hues = `red|blue|green|yellow|orange|purple|violet|pink|white|gr[ae]y|brown|gold(en)?|silver|clear|transparent|translucent|colou?red|marbled?|splatter(ed)?|swirl|turquoise|teal|magenta|lilac|lavender|amber|bronze|copper|cream|beige|maroon|burgundy|olive|mint|aqua|navy|coral|peach`

// 备注里可能用得上的句子：折门封套、侧标、哪一面多少转、厂牌纸袋、反着刻、胶色。这里只粗筛，算不算数由页面那头的 src/catalog/remarks.ts 定（tools/pack-notes.mjs）
var remark = regexp.MustCompile(`(?i)\bgate[ -]?fold` +
	`|\b(sides?|face|seite|lado|lato|kant) ?["'(]?([A-Z]{1,2}|\d)\b[^.;\n]{0,60}\b(33|45)\b|\b(33|45)\b[^.;\n]{0,40}\b(sides?|face|seite|lado|lato|kant) ?["'(]?([A-Z]|\d)\b` +
	`|\b(company|generic|die[ -]?cut|plain|house|stock)\b[^.;\n]{0,30}\b(sleeve|cover|jacket|bag)` +
	`|\binside[ -]?(to[ -])?out(side|ward|wards)?\b|\b(cent(er|re)|inner|inside)[ -](to|start)\b|\bfrom (the )?(cent(er|re)|inside|inner|label)\b|\breverse[ -]?(cut|groove)|\boutwards?\b|\bbackwards?\b` +
	`|\bobis?\b` +
	`|\b(` + hues + `)\b[^.;\n]{0,30}\b(vinyls?|wax)\b`)

// 每个版本备注里的这些句子，写到 remarks.tsv：专辑编号（没归到专辑的是 r 加发行号）、发行号、国家、格式、一句一列
func remarks(file, dir string) {
	t0 := time.Now()
	o, err := os.Create(dir + "/remarks.tsv")
	check(err)
	w := bufio.NewWriterSize(o, 1<<20)
	var mu sync.Mutex
	var n atomic.Int64
	each(file, func(r []byte) {
		f := in(r, "formats")
		if !bytes.Contains(f, []byte(`name="Vinyl"`)) && !bytes.Contains(f, []byte(`name="Shellac"`)) {
			return
		}
		l := said(in(r, "notes"))
		if len(l) == 0 {
			return
		}
		id := attrOf(r[:bytes.IndexByte(r, '>')+1], "id")
		k := string(in(r, "master_id"))
		if k == "" || k == "0" {
			k = "r" + id
		}
		fm, _ := format(f)
		n.Add(1)
		mu.Lock()
		fmt.Fprintf(w, "%s\t%s\t%s\t%s\t%s\n", k, id, text(in(r, "country")), fm, strings.Join(l, "\t"))
		mu.Unlock()
	})
	check(w.Flush())
	check(o.Close())
	fmt.Printf("%.0f 秒，%d 版的备注里有用得上的话\n", time.Since(t0).Seconds(), n.Load())
}

func said(notes []byte) (out []string) {
	if !remark.Match(notes) {
		return
	}
	for _, x := range sentence.Split(string(notes), -1) {
		if len(x) < 300 && remark.MatchString(x) && len(out) < 8 {
			out = append(out, tidy.Replace(text([]byte(x))))
		}
	}
	return
}
