package lowmere

import "testing"

func TestLetters(t *testing.T) {
	for _, c := range []struct {
		name string
		want int
	}{
		{"Tern", 4}, {"Möwe", 4}, {"", 0}, {"Blåhøne", 7}, {"東風", 2}, {"Anna Høy", 8},
	} {
		if got := Letters(c.name); got != c.want {
			t.Fatalf("Letters(%q) gave %d, but the painter needs %d.\nIn memory this name is %d bytes long: % x", c.name, got, c.want, len(c.name), c.name)
		}
	}
}
