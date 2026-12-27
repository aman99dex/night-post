package lowmere

// Your test for Fee. Fee is in fee.go. (The check gives this file the name fee_test.go. That is where tests live.)

import "testing"

func TestFee(t *testing.T) {
	fee, _ := Fee(8, 2)
	if fee != 10 {
		t.Fatal("wrong fee")
	}
	fee, _ = Fee(20, 10)
	if fee != 108 {
		t.Fatal("wrong fee")
	}
}
