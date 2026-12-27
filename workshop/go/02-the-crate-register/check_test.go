package lowmere

import (
	"slices"
	"testing"
)

func TestAdd(t *testing.T) {
	var r Register
	func() {
		defer func() {
			if p := recover(); p != nil {
				t.Fatalf("var r Register, then r.Add(\"Brandt\", 3): %v.\nNobody has made the map yet. A map that was never made can be read, but not written.", p)
			}
		}()
		r.Add("Brandt", 3)
	}()
	r.Add("Brandt", 2)
	if n, _ := r.Crates("Brandt"); n != 5 {
		t.Fatalf("After Add(\"Brandt\", 3) and Add(\"Brandt\", 2) there are %d crates, but it should be 5.", n)
	}
}

func TestCrates(t *testing.T) {
	var r Register
	if n, known := r.Crates("Brandt"); n != 0 || known {
		t.Fatalf("The register is empty, but Crates(\"Brandt\") says %d, %v. It should be 0, false.", n, known)
	}
	r.Add("Brandt", 3)
	r.Add("Pell", 0)
	r.Add("Marsh", 4)
	r.Add("Marsh", -4)
	for _, c := range []struct {
		owner, why string
		n          int
		known      bool
	}{
		{"Brandt", "He has 3 crates.", 3, true},
		{"Pell", "After Add(\"Pell\", 0) we know him, he only has no crates yet.", 0, true},
		{"Marsh", "She had 4 crates and took all of them home. We still know her.", 0, true},
		{"Voss", "Nobody with this name was ever here.", 0, false},
	} {
		if n, known := r.Crates(c.owner); n != c.n || known != c.known {
			t.Fatalf("Crates(%q) says %d, %v, but it should be %d, %v. %s", c.owner, n, known, c.n, c.known, c.why)
		}
	}
	if n := len(r.Lines()); n != 3 {
		t.Fatalf("Only 3 owners were added, but Lines gives %d lines. Asking for an owner must not write them into the register.", n)
	}
}

func TestLines(t *testing.T) {
	var r Register
	want := []string{"Ash: 2", "Ash Brothers: 4", "Brandt: 3", "Finch: 7", "Marsh: 1", "Pell: 0", "Rook: 5", "Voss: 12"}
	r.Add("Voss", 12)
	r.Add("Finch", 7)
	r.Add("Ash Brothers", 4)
	r.Add("Ash", 2)
	r.Add("Rook", 5)
	r.Add("Pell", 0)
	r.Add("Brandt", 3)
	r.Add("Marsh", 1)
	first := r.Lines()
	for try := range 100 {
		if got := r.Lines(); !slices.Equal(got, want) {
			more := ""
			if !slices.Equal(got, first) {
				more = "\nThe first time it was a different order: Go starts at a random place each time it walks over a map."
			} else if slices.IsSorted(got) {
				more = "\nThese are sorted lines, not sorted names: in \"Ash Brothers: 4\" and \"Ash: 2\", the space comes before the colon. Sort the names first, then make the lines."
			}
			t.Fatalf("Lines, asked %d times, gave\n    %q\nand it should be, by name,\n    %q%s", try+2, got, want, more)
		}
	}
}

func TestCopy(t *testing.T) {
	var r Register
	r.Add("Brandt", 3)
	second := r.Copy()
	if n, _ := second.Crates("Brandt"); n != 3 {
		t.Fatalf("The copy says that Brandt has %d crates, but it should be 3.", n)
	}
	second.Add("Brandt", 100)
	if n, _ := r.Crates("Brandt"); n != 3 {
		t.Fatalf("100 crates were added to the copy, and now the first register says %d and not 3.\nCopying the struct copied only the reference to the map. Both registers write into one map.", n)
	}
	var empty Register
	third := empty.Copy()
	func() {
		defer func() {
			if p := recover(); p != nil {
				t.Fatalf("Copy of an empty register, then Add on the copy: %v", p)
			}
		}()
		third.Add("Pell", 1)
	}()
	if _, known := empty.Crates("Pell"); known {
		t.Fatal("Something was added to the copy of an empty register, and the first register knows it too.")
	}
}
