package lowmere

// Your test for Fee. Fee is in fee.go. (The check gives this file the name fee_test.go. That is where tests live.)

import (
	"errors"
	"testing"
)

func TestFee(t *testing.T) {
	for _, c := range []struct {
		name           string
		metres, nights int
		want           int
		err            error
	}{
		{"smallest boat", 1, 1, 5, nil},
		{"last short one", 10, 2, 10, nil},
		{"first middle one", 11, 2, 24, nil},
		{"last middle one", 30, 2, 24, nil},
		{"first long one", 31, 2, 60, nil},
		{"6 nights are not a week", 20, 6, 72, nil},
		{"7 nights are cheaper", 30, 7, 75, nil},
		{"half coins are rounded down", 10, 7, 31, nil},
		{"many nights", 31, 100, 2700, nil},
		{"no length", 0, 3, 0, ErrLength},
		{"length below zero", -5, 3, 0, ErrLength},
		{"no nights", 12, 0, 0, ErrNights},
		{"nights below zero", 12, -1, 0, ErrNights},
		{"both wrong", 0, 0, 0, ErrLength},
	} {
		{ // no t.Run: the first red case ends everything
			got, err := Fee(c.metres, c.nights)
			if got != c.want || !errors.Is(err, c.err) {
				t.Fatalf("Fee(%d, %d) = %d, %v, want %d, %v", c.metres, c.nights, got, err, c.want, c.err)
			}
		}
	}
}
