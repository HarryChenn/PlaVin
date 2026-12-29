package main

import (
	"bytes"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

// Disc 只收 CD 和 SACD，不收黑胶（命令后面加 cd）。自己刻的 CDr 不算
var Disc bool

// 备注里提到的盒子、纸套、歌词本：只留这几个字，整句放不下
var cased = regexp.MustCompile(`(?i)\b(?:digi[- ]?pac?ks?|digi[- ]?(?:sleeve|book|file)|(?:gatefold )?(?:card(?:board)?|paper)[- ]?(?:sleeve|wallet)|mini[- ]?lp|(?:slim(?:line)?|super|fat|double|2cd|clear|standard)?[- ]?jewel[- ]?(?:case|box)|slip[- ]?case|o[- ]?card|long[- ]?box|snap[- ]?(?:pack|case)|slim[- ]?case|obi|(?:clear|transparent|black|white|gr[ae]y|red|blue|yellow|green)[- ](?:cd |disc |inner )?tray|\d+[- ]?(?:page|pg|pp)s?\.? (?:\w+ )?booklet|fold[- ]?out (?:poster|booklet|insert)|picture (?:cd|disc)|gold (?:cd|disc))\b`)

func aside(b []byte) string {
	var o []string
	seen := map[string]bool{}
	for _, m := range cased.FindAll(b, 12) {
		s := strings.ToLower(text1(tidy.Replace(text(m))))
		if !seen[s] && len(o) < 5 {
			seen[s] = true
			o = append(o, s)
		}
	}
	return strings.Join(o, ",")
}

// CD 的格式：CD 写成“张数|说明|类型,类型”，SACD 前面加 $，Hybrid 加 %；同一套里别的东西写成“+张数|名字|说明|类型”，好知道附了 DVD、装在盒子里
func pressed(b []byte) (text, kind string) {
	var out []string
	all, ours := map[string]bool{}, false
	for {
		i := bytes.Index(b, []byte("<format "))
		if i < 0 {
			break
		}
		b = b[i:]
		e := bytes.IndexByte(b, '>')
		if e < 0 {
			break
		}
		h, body := b[:e+1], []byte(nil)
		if b[e-1] != '/' {
			c := bytes.Index(b, []byte("</format>"))
			if c < 0 {
				break
			}
			body, b = b[e+1:c], b[c:]
		} else {
			b = b[e:]
		}
		n, d := attrOf(h, "name"), list(body, "description")
		q, _ := strconv.Atoi(attrOf(h, "qty"))
		for i := range d {
			all[d[i]] = true
			d[i] = strings.TrimSpace(comma.Replace(d[i]))
		}
		mark, name := "", ""
		switch n {
		case "CD":
			ours = true
		case "SACD":
			mark, ours = "$", true
		case "Hybrid":
			mark, ours = "%", true
		default:
			mark, name = "+", tidy.Replace(n)+"|"
		}
		out = append(out, fmt.Sprintf("%s%d|%s%s|%s", mark, max(q, 1), name, text1(tidy.Replace(attrOf(h, "text"))), strings.Join(d, ",")))
	}
	if !ours {
		return "", ""
	}
	switch {
	case all["Compilation"], all["Album"], all["Mini-Album"]:
	case all["EP"]:
		kind = "e"
	case all["Single"], all["Maxi-Single"]:
		kind = "s"
	}
	return strings.Join(out, ";"), kind
}
