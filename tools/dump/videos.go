package main

import (
	"bufio"
	"bytes"
	"encoding/binary"
	"encoding/json"
	"hash/fnv"
	"io"
	"os"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"unicode"
	"unicode/utf8"
)

// Discogs 用户给唱片挂的 YouTube 视频，配到曲目上。只收标题里写着这首歌、长度也接近的；
// 现场、混音、翻唱这类，唱片上没这么写就不要。

// Vid 一个视频
type Vid struct {
	ID    string
	Len   int
	Title string
}

var watch = regexp.MustCompile(`^https?://(?:www\.)?youtu(?:\.be/|be\.com/watch\?v=)([\w-]{11})$`)

func videos(b []byte) (out []Vid) {
	for _, x := range bytes.Split(b, []byte("</video>")) {
		i := bytes.Index(x, []byte("<video "))
		if i < 0 {
			continue
		}
		h := x[i : i+bytes.IndexByte(x[i:], '>')+1]
		m := watch.FindStringSubmatch(attrOf(h, "src"))
		if m == nil || attrOf(h, "embed") != "true" {
			continue
		}
		n, _ := strconv.Atoi(attrOf(h, "duration"))
		if t := text(in(x[i:], "title")); t != "" && n > 20 && n < 3600 {
			out = append(out, Vid{m[1], n, t})
		}
	}
	return
}

func cjk(c rune) bool { return unicode.In(c, unicode.Han, unicode.Hiragana, unicode.Katakana) }

// 拆成词；汉字、假名一个字算一个词，繁体当简体
func words(s string) []string { out, _ := cut(s); return out }

// 全角的字母数字当半角，半角的假名当全角
func wide(s string) string {
	if strings.IndexFunc(s, func(c rune) bool { return c > 0xff00 && c < 0xffa0 }) < 0 {
		return s
	}
	const kana = "ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン"
	to, out := []rune(kana), []rune{}
	for _, c := range s {
		n := len(out) - 1
		switch {
		case c >= 0xff01 && c <= 0xff5e:
			c -= 0xfee0
		case c >= 0xff66 && c <= 0xff9d:
			c = to[c-0xff66]
		case c == 0xff9e && n >= 0 && strings.ContainsRune("カキクケコサシスセソタチツテトハヒフヘホ", out[n]):
			out[n]++
			continue
		case c == 0xff9f && n >= 0 && strings.ContainsRune("ハヒフヘホ", out[n]):
			out[n] += 2
			continue
		}
		out = append(out, c)
	}
	return string(out)
}

// 顺便记下每个词前面有没有断开：中日文没有空格，“天空”和“天空之城”只能靠这个分
func cut(s string) (out []string, edge []bool) {
	var w strings.Builder
	free := true
	add := func(x string, e bool) { out, edge = append(out, x), append(edge, e) }
	end := func() {
		if w.Len() > 0 {
			add(w.String(), true)
			w.Reset()
			free = true
		}
	}
	defer func() { edge = append(edge, true) }()
	for _, c := range strings.ToLower(wide(s)) {
		switch {
		case cjk(c):
			end()
			if r, ok := simple[c]; ok {
				c = r
			}
			add(string(c), free)
			free = false
		case unicode.IsLetter(c) || unicode.IsNumber(c):
			if r, ok := flat[c]; ok {
				w.WriteString(r)
			} else {
				w.WriteRune(c)
			}
		case c == '\'' || c == '’' || c == '´' || c == '`' || unicode.IsMark(c):
		case c == '&':
			end()
			add("and", true)
			free = true
		default:
			end()
			free = true
		}
	}
	end()
	return
}

// 网站搜索用的字表，在仓库根目录下运行；测试时在这个文件夹里
func table(n string) ([]byte, error) {
	if b, err := os.ReadFile("src/catalog/" + n); err == nil {
		return b, nil
	}
	return os.ReadFile("../../src/catalog/" + n)
}

// 繁体 → 简体，和网站搜索用同一张表
var simple = func() map[rune]rune {
	b, err := table("t2s.json")
	check(err)
	t := ""
	check(json.Unmarshal(b, &t))
	m, r := map[rune]rune{}, []rune(t)
	for i := 0; i+1 < len(r); i += 2 {
		m[r[i]] = r[i+1]
	}
	return m
}()

// 认歌用的：只差大小写、标点、繁简的是同一首
func key(s string) string { return jian(plain(s)) }

func jian(s string) string {
	return strings.Map(func(c rune) rune {
		if r, ok := simple[c]; ok {
			return r
		}
		return c
	}, s)
}

var flat = func() map[rune]string {
	m := map[rune]string{'ß': "ss", 'æ': "ae", 'œ': "oe", 'ø': "o", 'ł': "l", 'đ': "d", 'ı': "i"}
	for k, v := range map[string]string{"a": "àáâãäåāăą", "c": "çćĉċč", "d": "ď", "e": "èéêëēĕėęě", "g": "ĝğġģ", "h": "ĥ", "i": "ìíîïĩīĭį", "j": "ĵ", "k": "ķ", "l": "ĺļľ", "n": "ñńņň", "o": "òóôõöōŏő", "r": "ŕŗř", "s": "śŝşšș", "t": "ţťț", "u": "ùúûüũūŭůűų", "w": "ŵ", "y": "ýÿŷ", "z": "źżž"} {
		for _, c := range v {
			m[c] = k
		}
	}
	return m
}()

// 说明是另一个录音的词
var strange = map[string]bool{"live": true, "remix": true, "mix": true, "rmx": true, "dub": true, "instrumental": true, "acoustic": true, "demo": true, "cover": true, "covers": true, "karaoke": true, "reaction": true, "lesson": true, "tutorial": true, "tribute": true, "rehearsal": true, "bootleg": true, "edit": true, "extended": true, "reprise": true, "unplugged": true, "outtake": true, "concert": true, "tour": true, "slowed": true, "nightcore": true, "8d": true, "teaser": true, "trailer": true, "snippet": true, "preview": true, "backing": true, "playthrough": true, "interview": true, "medley": true, "megamix": true, "mashup": true, "unboxing": true, "vivo": true, "directo": true, "concierto": true, "konzert": true, "koncert": true, "концерт": true, "sped": true, "reverb": true, "parody": true, "drumless": true, "ringtone": true, "vs": true, "acapella": true, "dj": true, "hour": true, "hours": true, "loop": true, "making": true}

// 中日韩文里说明是另一个录音的话。这些字是一个个拆开的，要连起来看；写成简体。ドライブ（兜风）、トライブ、アライブ 不是 ライブ
var other = regexp.MustCompile(`现场|演唱会|音乐会|翻唱|(?:^|[^队团])伴奏|卡拉|纯音乐|(?:钢琴|吉他|古筝|二胡|慢速|女生|男生)版|教学|串烧|消音|混音|(?:^|[^トドアァ])ラ(?:イブ|イヴ)|実況|カラオケ|カバー|(?:歌|弾|叩|吹|踊|演奏し|唄)(?:っ|い|)てみた|コンサート|オルゴール|メドレー|リミックス|라이브|커버|노래방|콘서트`)

// 整张唱片放在一个视频里。也有人把单曲写成 “Full Album Stream”，所以还要看长度
var whole = regexp.MustCompile(`(?i)full (album|ep|lp)\b|complete album|[aá]lbum completo|全碟|全集|整张`)

// 重制、单曲版、“2019 Mix” 这类还是同一个录音，不算另一个版本
var same = regexp.MustCompile(`(?i)\b(19|20)\d\d (stereo |mono )?(re-?)?mix\b|\b(original|album|single|lp|stereo|mono|radio|full|vinyl|7"|12") ?(mix|edit|version|remaster(ed)?)\b|\bre-?mastered( mix)?\b|\bofficial (live )?(music )?video\b`)

func find(l, x []string) int {
	for i := 0; i+len(x) <= len(l); i++ {
		ok := true
		for j := range x {
			if l[i+j] != x[j] {
				ok = false
				break
			}
		}
		if ok {
			return i
		}
	}
	return -1
}

// 曲名在标题里的位置，空格写法不同也算（BabyBaby、Everynight），太短的不算（Alive 和 “a live”）
func spot(l, x []string) (int, int) {
	j := strings.Join(x, "")
	if utf8.RuneCountInString(j) < 6 {
		return -1, -1
	}
	for p := range l {
		s := ""
		for q := p; q < len(l) && len(s) < len(j); q++ {
			if s += l[q]; !strings.HasPrefix(j, s) {
				break
			}
			if s == j {
				return p, q + 1
			}
		}
	}
	return -1, -1
}

// 现场专辑上的视频写着现场是应该的
var stage = regexp.MustCompile(`(?i)\blive\b|\bconcerts?\b|unplugged|\bvivo\b|\bdirecto?\b|\bconcierto\b|kon[zc]ert\b|концерт|现场|演唱会|音乐会|(?:^|[^トドアァ])ラ(?:イブ|イヴ)|コンサート|実況|实况|라이브|콘서트|실황`)
var stageWords = map[string]bool{"live": true, "concert": true, "tour": true, "unplugged": true, "vivo": true, "directo": true, "concierto": true, "konzert": true, "koncert": true, "концерт": true}

// 汉字歌名的拼音，一字多音都认：标题只写了 “Fu Mu” 的，是《浮木》
var reads = func() map[string]string {
	b, err := table("pinyin.json")
	check(err)
	t, m := map[string]string{}, map[string]string{}
	check(json.Unmarshal(b, &t))
	for k, l := range t {
		for _, c := range l {
			if m[string(c)] != "" {
				m[string(c)] += "|"
			}
			m[string(c)] += k
		}
	}
	return m
}()

func spell(n []string) *regexp.Regexp {
	if len(n) < 2 {
		return nil
	}
	p := "^"
	for _, c := range n {
		if reads[c] == "" {
			return nil
		}
		p += "(?:" + reads[c] + ")"
	}
	return regexp.MustCompile(p + "$")
}

var names1 = regexp.MustCompile(`\s*(?:[=/,&、]| feat\.? | with )\s*`)
var equal = regexp.MustCompile(` = | / `)

// 时长写成秒，没写是 0
func seconds(s string) (n int) {
	for _, x := range strings.Split(s, ":") {
		v, err := strconv.Atoi(strings.TrimSpace(x))
		if err != nil {
			return 0
		}
		n = n*60 + v
	}
	return
}

// 同一位艺人的同一首歌，别的唱片（单曲、精选集、CD）上挂的视频：专辑上没有时从这里补
type cand struct {
	ID    [11]byte
	Len   uint16
	Votes uint16
}

const shards = 256

var pool [shards]struct {
	sync.Mutex
	m map[uint64][]cand
}

func hash(artist, title string) uint64 {
	h := fnv.New64a()
	h.Write([]byte(strings.TrimPrefix(jian(plain(artist)), "the")))
	h.Write([]byte{0})
	h.Write([]byte(title))
	return h.Sum64()
}

// 记下一张唱片上配好的视频。现场专辑的不记，那是另一个录音
var nobody = map[string]bool{"": true, "various": true, "unknownartist": true, "noartist": true, "traditional": true, "variousartists": true}

func share(r *Rel) {
	for _, w := range words(r.Title) {
		if strange[w] && w != "mix" {
			return
		}
	}
	l := []*Rel{r}
	used, by := match(l, l, nil, false)
	if len(used) == 0 {
		return
	}
	done := map[int]bool{}
	for _, t := range r.Tracks {
		c := append(strings.Split(t, "\t"), "", "", "")
		k := key(c[1])
		n, ok := by[k]
		if !ok || done[n] || used[n].Len > 65000 {
			continue
		}
		done[n] = true
		who := c[3]
		if who == "" {
			who = r.Artist
		}
		if nobody[plain(who)] {
			continue
		}
		v := cand{Len: uint16(used[n].Len), Votes: 1}
		copy(v.ID[:], used[n].ID)
		for _, x := range called(c[1]) {
			v.keep(hash(who, strings.Join(x, "")))
			if c[3] == "" && len(r.Who) == 1 {
				v.keep(hash(strconv.Itoa(r.Who[0]), strings.Join(x, "")))
			}
		}
	}
}

func (v cand) keep(h uint64) {
	p := &pool[h%shards]
	p.Lock()
	defer p.Unlock()
	if p.m == nil {
		p.m = map[uint64][]cand{}
	}
	x := p.m[h]
	for i := range x {
		if x[i].ID == v.ID {
			if x[i].Votes < 65000 {
				x[i].Votes++
			}
			return
		}
	}
	if len(x) < 12 {
		p.m[h] = append(x, v)
	}
}

// 一首歌的几种叫法：“原名 = 译名”两边都算
func called(title string) (l [][]string) {
	seen := map[string]bool{}
	for _, x := range append([]string{title}, equal.Split(title, -1)...) {
		if w := words(x); len(w) > 0 && !seen[strings.Join(w, " ")] {
			seen[strings.Join(w, " ")] = true
			l = append(l, w)
		}
	}
	return
}

// 去掉括号里附注的原名、合作的人：“Jamais Je Ne Vivrai Sans Toi (Io Che Non Vivo Senza Te)”。括号里说的是哪个版本、第几段时不去
var bracket = regexp.MustCompile(`\s*[(\[（【][^()\[\]（）【】]*[)\]）】]\s*`)
var variant = regexp.MustCompile(`(?i)[0-9]|\b(?:versi\S*|vers\.?|fassung|edit\S*|re\S*|\S*mix\S*|\S*cap+el+as?|\S*strumental|dub\S*|\S*take|part|pt|parte|teil|mono|stereo|vocal\S*|voice|voix|inst\S*|long|short|full|radio|original\S*|theme|main|end|opening|closing|alt\S*|club|dance|slow|fast|first|second|third|beats?|bonus|clean|dirty|explicit|unreleased|unissued|interpretation|rough|single|album|lp|ep|tv|track|ext|medley|i+|iv|v|live|vivo|part[iy]e?|movement|allegro\S*|andante|adagio|presto|largo|excerpt|extrait|continued|conclusion|english|french|german|spanish|italian|japanese|deutsch|español|italiano|français\S*)\b|版|編|篇|曲|番|楽章|乐章|その`)

// 电子、嘻哈唱片的括号里多半是混音的名字，只去掉合作的人和出处
var guest = regexp.MustCompile(`(?i)^\s*[(\[（【]\s*(?:feat\S*|ft\.?|featuring|with|from|aus|de la|tema de|theme from)\s`)

func bare(t string, r *Rel) string {
	club := r.Bits&(1<<2|1<<5) != 0
	for _, x := range bracket.FindAllString(t, -1) {
		if club && !guest.MatchString(x) || variant.MatchString(x) || other.MatchString(jian(x)) || slices.ContainsFunc(words(x), func(w string) bool { return strange[w] }) {
			return ""
		}
	}
	if b := strings.TrimSpace(bracket.ReplaceAllString(t, " ")); b != t && !equal.MatchString(b) && !common.MatchString(strings.Join(words(b), "")) {
		return b
	}
	return ""
}

// 谁都用的名字（Intro、Allegro、Side A）：同一位艺人也有好几首，要时长几乎一样才借
var common = regexp.MustCompile(`^(?:intro|introduction|outro|interlude|interludio|untitled|theme|maintheme|maintitle|title|titles|overture|ouverture|prelude|preludio|finale|final|medley|version|skit|instrumental|part|side[a-f]?|allegro|andante|adagio|presto|largo|lento|menuetto|minuet|scherzo|rondo|moderato|vivace|allegretto|andantino|aria|sonata|suite|fuga|fugue|waltz|tango|blues|jam|dub|improvisation|dialogue|dialog|speech|credits|opening|ending|bonusbeats?|acapella|前奏|序曲|序|尾声|间奏|插曲|主题曲|オープニング|エンディング|イントロ|テーマ)(?:[0-9]+|i{1,3}|iv|v)?$`)

// 从别的唱片上补：长度写了的要接近，没写的用挂得最多的那个
func borrow(who string, names [][]string, lens []int) (v Vid, ok bool) {
	top := 0
	for _, n := range names {
		j := strings.Join(n, "")
		if x, s := look(hash(who, j), lens, common.MatchString(j)); s > top {
			top, v, ok = s, x, true
		}
	}
	return
}

func look(h uint64, lens []int, dull bool) (v Vid, top int) {
	if dull && len(lens) == 0 {
		return
	}
	for _, x := range pool[h%shards].m[h] {
		n, s := int(x.Len), int(x.Votes)*10
		if len(lens) > 0 {
			near := 1 << 30
			for _, l := range lens {
				near = min(near, max(l-n, n-l))
			}
			if near > 15 && near*12 > n || dull && near > 2 {
				continue
			}
			s += 40 - min(near, 40)
		} else if n > 900 {
			continue
		}
		if s > top {
			top, v = s, Vid{ID: string(x.ID[:]), Len: n}
		}
	}
	return
}

func savePool(file string) {
	f, err := os.Create(file)
	check(err)
	w, b := bufio.NewWriterSize(f, 1<<20), []byte(nil)
	for i := range pool {
		for k, l := range pool[i].m {
			for _, c := range l {
				b = binary.LittleEndian.AppendUint64(b[:0], k)
				b = append(b, c.ID[:]...)
				b = binary.LittleEndian.AppendUint16(b, c.Len)
				w.Write(binary.LittleEndian.AppendUint16(b, c.Votes))
			}
		}
	}
	check(w.Flush())
	check(f.Close())
}

func loadPool(file string) (n int) {
	f, err := os.Open(file)
	check(err)
	defer f.Close()
	r, b := bufio.NewReaderSize(f, 1<<20), make([]byte, 23)
	for {
		if _, err := io.ReadFull(r, b); err != nil {
			return
		}
		k, c := binary.LittleEndian.Uint64(b), cand{Len: binary.LittleEndian.Uint16(b[19:]), Votes: binary.LittleEndian.Uint16(b[21:])}
		copy(c.ID[:], b[8:])
		p := &pool[k%shards]
		if p.m == nil {
			p.m = map[uint64][]cand{}
		}
		p.m[k] = append(p.m[k], c)
		n++
	}
}

// 一张专辑：每份曲目表里的每一首配哪个视频。返回用上的视频和 曲名 → 第几个
func match(l []*Rel, sets []*Rel, more []Vid, fill bool) (used []Vid, by map[string]int) {
	var all []Vid
	have := map[string]bool{}
	add := func(v Vid) {
		if !have[v.ID] {
			have[v.ID] = true
			all = append(all, v)
		}
	}
	for _, r := range l {
		for _, v := range r.Vids {
			add(v)
		}
	}
	for _, v := range more {
		add(v)
	}
	by = map[string]int{}
	if len(all) == 0 && !fill {
		return
	}
	type song struct {
		key   string
		who   string
		names [][]string
		full  int
		py    []*regexp.Regexp
		lens  []int
		own   map[string]bool
	}
	songs, at := []*song{}, map[string]*song{}
	for _, r := range sets {
		// 去掉括号以后同一张里有两首一样的，就分不清了
		twin := map[string]int{}
		for _, t := range r.Tracks {
			c := append(strings.Split(t, "\t"), "")
			twin[key(c[1])]++
			if b := key(bare(c[1], r)); b != "" && b != key(c[1]) {
				twin[b]++
			}
		}
		for _, t := range r.Tracks {
			c := append(strings.Split(t, "\t"), "", "", "")
			k := key(c[1])
			if k == "" {
				continue
			}
			s := at[k]
			if s == nil {
				s = &song{key: k, who: c[3], own: map[string]bool{}}
				if s.who == "" {
					s.who = r.Artist
				}
				s.names = called(c[1])
				s.full = len(s.names)
				if b := bare(c[1], r); utf8.RuneCountInString(b) > 4 && twin[key(b)] == 1 {
					s.names = append(s.names, words(b))
				}
				for _, w := range s.names {
					s.py = append(s.py, spell(w))
				}
				for _, w := range words(c[1] + " " + l[0].Title) {
					s.own[w] = true
				}
				at[k] = s
				songs = append(songs, s)
			}
			if n := seconds(c[2]); n > 0 {
				s.lens = append(s.lens, n)
			}
		}
	}
	// 艺人可能写成“王菲 = Faye Wong”“A & B”，长的先认
	artist, sure, seen := [][]string{}, 0, map[string]bool{}
	for i, x := range append(append([]string{l[0].Artist}, strings.Split(l[0].Artist, " = ")...), names1.Split(l[0].Artist, -1)...) {
		if w := words(x); len(w) > 0 && (i == 0 || len(strings.Join(w, "")) > 2) && !seen[strings.Join(w, " ")] {
			seen[strings.Join(w, " ")] = true
			artist = append(artist, w)
			if i <= 1+strings.Count(l[0].Artist, " = ") {
				sure = len(artist)
			}
		}
	}
	album, show := jian(strings.ToLower(l[0].Title)), stage.MatchString(jian(l[0].Title))
	type hit struct {
		v, score int
	}
	best := map[*song][]hit{}
	for i, v := range all {
		full, edge := cut(same.ReplaceAllString(v.Title, " "))
		odd, gig := false, false
		for _, x := range other.FindAllString(jian(strings.ToLower(v.Title)), -1) {
			ok := strings.Contains(album, x)
			for _, s := range songs {
				ok = ok || strings.Contains(s.key, x)
			}
			if !ok && stage.MatchString(x) {
				gig = true
			} else {
				odd = odd || !ok
			}
		}
		if odd {
			continue
		}
		for _, a := range artist {
			if q := find(full, a); q >= 0 {
				edge[q], edge[q+len(a)] = true, true
			}
		}
		// 整个标题都是拉丁字母：去掉艺人名和开头的序号，剩下的可能是拼音
		roman := ""
		for i, w := range full {
			if c, _ := utf8.DecodeRuneInString(w); c > 127 {
				roman = ""
				break
			} else if i > 0 || c > '9' {
				roman += w
			}
		}
		for _, a := range artist {
			roman = strings.Replace(roman, strings.Join(a, ""), "", 1)
		}
		// 几份曲目表里写法不同的同一首（一棵蘋果 / 一顆蘋果 = The Apple）都算
		var top []*song
		var pts []int
		long, gain, name := 0, 0, ""
		// 先找写得一样的；没有再试去掉括号的；还没有才放宽空格和拼音
		for loose := range 3 {
			if top != nil {
				break
			}
			for _, s := range songs {
				for i, n := range s.names {
					if loose == 0 && i >= s.full || loose == 1 && i < s.full {
						continue
					}
					p := find(full, n)
					e := p + len(n)
					if loose > 1 {
						if p, e = spot(full, n); p < 0 && s.py[i] != nil && roman != "" && s.py[i].MatchString(roman) {
							p, e = 0, len(full)
						}
					}
					if p < 0 {
						continue
					}
					rest := append(append([]string{}, full[:p]...), full[e:]...)
					// 多出来的话：打分时只去掉全名，两人各唱一面的单曲才不会挑成另一位唱的
					extra := 0
					for i, a := range artist {
						if q := find(rest, a); q >= 0 {
							rest = append(append([]string{}, rest[:q]...), rest[q+len(a):]...)
						}
						if i < sure {
							extra = len(rest)
						}
					}
					size, han := len([]rune(strings.Join(n, ""))), 0
					for _, w := range n {
						if c, _ := utf8.DecodeRuneInString(w); cjk(c) {
							han++
						}
					}
					// 中日文的歌名两三个字就够认：前后要断开，一个字的旁边不能有太多别的话
					if han > 0 && han == len(n) {
						if size < 4 && (!edge[p] || !edge[e]) || size == 1 && len(rest) > 4 {
							continue
						}
					} else
					// 太短的名字，只有除了艺人以外没别的话时才算
					if size < 4 && len(rest) > 1 || len(n) == 1 && size < 7 && len(rest) > 6 {
						continue
					}
					// “Untitled” 配上 “Untitled 4”、“第一部分” 配上 “第二部分” 都不对
					next := ""
					if e < len(full) {
						next = full[e]
					}
					bad := n[0] == "untitled" && len(n) == 1 || (len(next) < 3 && next != "" && next[0] >= '0' && next[0] <= '9' || next == "pt" || next == "part" || next == "ii" || next == "iii") && !s.own[next]
					alive := gig
					for _, w := range rest {
						if strange[w] && !s.own[w] {
							alive = alive || stageWords[w]
							bad = bad || !stageWords[w]
						}
					}
					near := 1 << 30
					for _, x := range s.lens {
						near = min(near, max(x-v.Len, v.Len-x))
					}
					// 现场的不要，除非唱片就是现场，或者长度只差两三秒：那就是唱片上的这一段
					if bad || alive && !show && near > 3 {
						continue
					}
					g := 100 - min(extra, 12)*4 - (loose+1)/2*60
					if alive && !show {
						g -= 40
					}
					if len(s.lens) > 0 {
						if near > 25 && near*5 > v.Len {
							continue
						}
						g += 30 - min(near, 30)
					} else if v.Len > 1500 || v.Len > 420 && whole.MatchString(jian(v.Title)) {
						continue
					}
					if j := strings.Join(n, ""); j == name && size == long && !slices.Contains(top, s) {
						top, pts, gain = append(top, s), append(pts, g), max(gain, g)
					} else if size > long || size == long && g > gain && j != name {
						top, pts, long, gain, name = []*song{s}, []int{g}, size, g, j
					}
				}
			}
		}
		for x, s := range top {
			best[s] = append(best[s], hit{i, pts[x]})
		}
	}
	for _, s := range songs {
		h := best[s]
		if len(h) == 0 {
			if fill {
				v, ok := Vid{}, false
				if !nobody[plain(s.who)] {
					v, ok = borrow(s.who, s.names[:s.full], s.lens)
				}
				if !ok && s.who == l[0].Artist && len(l[0].Who) == 1 && !nobody[plain(s.who)] {
					v, ok = borrow(strconv.Itoa(l[0].Who[0]), s.names[:s.full], s.lens)
				}
				if ok {
					by[s.key] = len(used)
					used = append(used, v)
				}
			}
			continue
		}
		sort.SliceStable(h, func(a, b int) bool { return h[a].score > h[b].score })
		by[s.key] = len(used)
		used = append(used, all[h[0].v])
	}
	return
}
