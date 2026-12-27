package main

// 视频配曲目的规则。运行：go test tools/dump/*.go
import "testing"

func TestMatch(t *testing.T) {
	for _, c := range []struct {
		artist, title, track, video string
		n                           int
		ok                          bool
	}{
		// 中日文短歌名看前后有没有断开，繁简算一样
		{"王菲", "胡思亂想", "天空", "王菲 - 天空 MV", 240, true},
		{"王菲", "胡思亂想", "天空", "王菲《天空》1994", 240, true},
		{"王菲", "胡思亂想", "天空", "久石讓 天空之城", 240, false},
		{"姚蘇蓉", "精選", "愛你", "姚苏蓉 爱你", 180, true},
		{"黃卓穎", "從零開始", "浮木", "Fu Mu", 275, true},
		{"Moon Riders", "Moon Riders", "紅・Junction", "紅・ＪＵＮＣＴＩＯＮ", 270, true},
		// 空格写法不同；太短的不算
		{"江欣燕", "Baby Baby", "Baby Baby\t4:09", "江欣燕 - BabyBaby.wmv", 245, true},
		{"X", "Y", "Alive", "X - A Live Show", 200, false},
		// 译名写在等号另一边
		{"Communards", "Communards", "No Me Dejes Asi = Don't Leave Me This Way", "The Communards - Don't Leave Me This Way", 277, true},
		// 括号里附注原名的；电子、第几段、哪个版本的不去
		{"Richard Anthony", "X", "Dans Tous Les Pays (Dancing In The Street)", "Richard Anthony - Dans tous les pays", 160, true},
		{"X", "Y", "Long Story (Part 2)", "X - Long Story", 160, false},
		// 另一个录音
		{"Y", "Z", "Hello World", "Y - Hello World (Live)", 200, false},
		{"Y", "Z", "Hello World\t3:21", "Y - Hello World (Live)", 200, true},
		{"Y", "Live In Tokyo", "Hello World", "Y - Hello World (Live)", 200, true},
		{"Mercedes Sosa", "Z", "Alfonsina Y El Mar\t4:33", "Alfonsina y el mar (En Vivo)", 262, false},
		{"中島みゆき", "Z", "わかれうた", "わかれうた（中島みゆき）カバー", 226, false},
		{"佐井好子", "Z", "ドライブ", "佐井好子 ドライブ", 226, true},
		{"佐井好子", "Z", "紅い花", "佐井好子 紅い花 ライブ", 226, false},
		// 整张 EP 不是同名的那一首；单曲写成 Full Album Stream 的算
		{"Nausea", "Cybergod", "Cybergod", "NAUSEA - Cybergod [FULL EP]", 527, false},
		{"Neko Case", "The Tigers", "This Little Light", `Neko Case - "This Little Light" (Full Album Stream)`, 181, true},
	} {
		r := &Rel{Artist: c.artist, Title: c.title, Tracks: []string{"A1\t" + c.track}, Vids: []Vid{{"AAAAAAAAAAA", c.n, c.video}}}
		if used, _ := match([]*Rel{r}, []*Rel{r}, nil, false); (len(used) > 0) != c.ok {
			t.Errorf("%s ← %s：配上 %v，应为 %v", c.track, c.video, len(used) > 0, c.ok)
		}
	}
}

// 写全了的比去掉括号的优先，全名比沾边的优先
func TestBest(t *testing.T) {
	r := &Rel{Artist: "Mantronix", Title: "Simple Simon", Tracks: []string{"A1\tSimple Simon (You Gotta Rock Hard)\t4:00", "A2\tSimple Simon Says"}, Vids: []Vid{{"AAAAAAAAAAA", 238, "Mantronix - Simple Simon"}, {"BBBBBBBBBBB", 243, "Mantronix - Simple Simon (You Gotta Rock Hard) (1988)"}, {"CCCCCCCCCCC", 200, "Mantronix - Simple Simon Says"}}}
	used, by := match([]*Rel{r}, []*Rel{r}, nil, false)
	for k, want := range map[string]string{"simplesimonyougottarockhard": "BBBBBBBBBBB", "simplesimonsays": "CCCCCCCCCCC"} {
		if i, ok := by[k]; !ok || used[i].ID != want {
			t.Errorf("%s 配错了：%v %v", k, by, used)
		}
	}
}
