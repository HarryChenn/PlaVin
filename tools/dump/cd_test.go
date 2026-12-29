package main

import "testing"

func TestPressed(t *testing.T) {
	f, k := pressed([]byte(`<format name="CD" qty="2" text="Digipak"><descriptions><description>Album</description><description>Reissue</description></descriptions></format><format name="DVD" qty="1" text=""><descriptions><description>NTSC</description></descriptions></format>`))
	if f != "2|Digipak|Album,Reissue;+1|DVD||NTSC" || k != "" {
		t.Fatal(f, k)
	}
	if f, k = pressed([]byte(`<format name="SACD" qty="1" text="SHM-SACD"><descriptions><description>Single</description></descriptions></format>`)); f != "$1|SHM-SACD|Single" || k != "s" {
		t.Fatal(f, k)
	}
	if f, _ = pressed([]byte(`<format name="Vinyl" qty="1" text=""></format><format name="CDr" qty="1" text=""></format>`)); f != "" {
		t.Fatal(f)
	}
	if s := aside([]byte("Comes in a standard jewel case with clear tray, 16-page booklet and OBI. Another Jewel Case.")); s != "standard jewel case,clear tray,16-page booklet,obi,jewel case" {
		t.Fatal(s)
	}
}
