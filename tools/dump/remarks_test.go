package main

import (
	"reflect"
	"testing"
)

func TestSaid(t *testing.T) {
	n := []byte("Recorded in 1973.\nGatefold sleeve with lyrics\nSide A plays at 45 RPM, side B plays at 33 ⅓ RPM. Total time side A 24 minutes.\nIssued in a generic white sleeve. Pressed on red vinyl! Made in Germany &amp; France. Side A plays from the inside out")
	want := []string{"Gatefold sleeve with lyrics", "Side A plays at 45 RPM, side B plays at 33 ⅓ RPM", "Issued in a generic white sleeve", "Pressed on red vinyl", "Side A plays from the inside out"}
	if got := said(n); !reflect.DeepEqual(got, want) {
		t.Errorf("%q", got)
	}
	if got := said([]byte("Nothing here\nJust credits")); got != nil {
		t.Errorf("%q", got)
	}
}
