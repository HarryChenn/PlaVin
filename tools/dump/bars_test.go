package main

import (
	"reflect"
	"testing"
)

func TestBar(t *testing.T) {
	for _, x := range [][2]string{
		{"0 7464-38935-1 0", "0074643893510"}, {"074643893510", "0074643893510"}, {"7464-38935-1", "0074643893510"}, {"07464389351", "0074643893510"},
		{"5 099902 987613", "5099902987613"}, {"0074643893510", "0074643893510"}, {"00074643893510", "0074643893510"},
		{"074643893511", ""}, {"5099902987610", ""}, {"0000000000000", ""}, {"ABC-123", ""}, {"SHVL 804", ""}, {"", ""}, {"123", ""},
	} {
		if got := bar(x[0]); got != x[1] {
			t.Errorf("%q → %q，应该是 %q", x[0], got, x[1])
		}
	}
}

func TestBarsOf(t *testing.T) {
	r := []byte(`<release id="1"><identifiers><identifier type="Barcode" description="Text" value="0 7464-38935-1 0"/><identifier type="Barcode" description="Scanned" value="074643893510"/><identifier type="Matrix / Runout" value="5099902987613"/><identifier type="Barcode" value="5 099902 987613"/></identifiers></release>`)
	if got := barsOf(r); !reflect.DeepEqual(got, []string{"0074643893510", "5099902987613"}) {
		t.Error(got)
	}
	if got := barsOf([]byte(`<release id="1"><identifiers/></release>`)); got != nil {
		t.Error(got)
	}
}
