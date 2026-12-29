package main

import "testing"

func TestMaster(t *testing.T) {
	if s := master([]byte(`<master id="10362"><main_release>1</main_release><genres><genre>Rock</genre><genre>Jazz</genre></genres><styles><style>City Pop</style></styles><year>1973</year><title>The Dark Side Of The Moon</title><videos><video src="x"><title>1983</title></video></videos></master>`)); s != "10362\t1973\t65545\n" {
		t.Fatal(s)
	}
	if s := master([]byte(`<master id="7"><genres/><year>0</year></master>`)); s != "7\t0\t0\n" {
		t.Fatal(s)
	}
}
