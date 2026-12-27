package lowmere

import (
	"cmp"
	"slices"
	"testing"
	"time"
)

type Stones int

type Berth struct {
	Quay   string
	Number int
}

func biggest[T cmp.Ordered](t *testing.T, got T, ok bool, want T, items []T) {
	t.Helper()
	if !ok || got != want {
		t.Fatalf("Biggest(%#v) gave %#v, %v, but it should be %#v, true.", items, got, ok, want)
	}
}

func TestBiggest(t *testing.T) {
	ints, words, stones, cold := []int{3, 9, 4}, []string{"Gull", "Tern", "Rook"}, []Stones{12, 7}, []float64{-7.5, -2.5, -11}
	a, ok := Biggest(ints)
	biggest(t, a, ok, 9, ints)
	b, ok := Biggest(words)
	biggest(t, b, ok, "Tern", words)
	c, ok := Biggest(stones)
	biggest(t, c, ok, 12, stones)
	d, ok := Biggest(cold)
	biggest(t, d, ok, -2.5, cold)
	if e, ok := Biggest([]int{}); ok || e != 0 {
		t.Fatalf("Biggest of nothing gave %d, %v, but it should be 0, false.", e, ok)
	}
}

func TestSortedKeys(t *testing.T) {
	if got := SortedKeys(map[string]int{"Tern": 1, "Gull": 2, "Rook": 3}); !slices.Equal(got, []string{"Gull", "Rook", "Tern"}) {
		t.Fatalf("SortedKeys of the ships Tern, Gull and Rook gave %q.", got)
	}
	if got := SortedKeys(map[int]bool{100: true, 9: false, -3: true}); !slices.Equal(got, []int{-3, 9, 100}) {
		t.Fatalf("SortedKeys of 100, 9 and -3 gave %v.", got)
	}
	if got := SortedKeys(map[Stones]string{7: "Pell", 5: "Voss"}); !slices.Equal(got, []Stones{5, 7}) {
		t.Fatalf("SortedKeys of 7 and 5 stones gave %v.", got)
	}
}

func TestShelf(t *testing.T) {
	shelf := NewShelf[string, int](2)
	if n, ok := shelf.Get("tea"); ok || n != 0 {
		t.Fatalf("The shelf is empty, but Get(\"tea\") gave %d, %v. It should be 0, false.", n, ok)
	}
	shelf.Put("tea", 1)
	shelf.Put("rope", 2)
	if n, ok := shelf.Get("tea"); !ok || n != 1 {
		t.Fatalf("Put(\"tea\", 1), Put(\"rope\", 2), then Get(\"tea\") gave %d, %v. It should be 1, true.", n, ok)
	}
	shelf.Put("salt", 3)
	if _, ok := shelf.Get("tea"); !ok {
		t.Fatal("A shelf for 2 things. Put tea, put rope, get tea, put salt. The rope was not used for the longest time, but the tea was thrown away.\nGet must count as using.")
	}
	if _, ok := shelf.Get("rope"); ok || shelf.Len() != 2 {
		t.Fatalf("A shelf for 2 things. Put tea, put rope, get tea, put salt. The rope should be gone, but Get(\"rope\") says %v and there are %d things.", ok, shelf.Len())
	}

	shelf = NewShelf[string, int](2)
	shelf.Put("tea", 1)
	shelf.Put("rope", 2)
	shelf.Put("tea", 10)
	if shelf.Len() != 2 {
		t.Fatalf("Put tea 1, put rope 2, put tea 10. There are %d things on the shelf, and it should be 2.", shelf.Len())
	}
	shelf.Put("salt", 3)
	if n, ok := shelf.Get("tea"); !ok || n != 10 {
		t.Fatalf("A shelf for 2 things. Put tea 1, put rope 2, put tea 10, put salt 3. The rope was not used for the longest time, so the tea is still there.\n"+
			"But Get(\"tea\") gave %d, %v, and it should be 10, true.", n, ok)
	}

	berths := NewShelf[Berth, []string](3)
	berths.Put(Berth{"north", 4}, []string{"Tern", "Gull"})
	if ships, ok := berths.Get(Berth{"north", 4}); !ok || len(ships) != 2 {
		t.Fatalf("A shelf with structs as keys and lists on it: Get gave %q, %v.", ships, ok)
	}
}

func TestBigShelf(t *testing.T) {
	const size = 200_000
	within(3*time.Second, "200,000 things on the shelf, and 200,000 more to put and to get. This takes more than 3 seconds.\nDoes Get or Put walk along the whole shelf?", func() {
		shelf := NewShelf[int, int](size)
		for i := range size {
			shelf.Put(i, i)
		}
		for i := range 100_000 {
			shelf.Get(size - 1 - i%size)
			shelf.Put(size+i, i)
		}
		if shelf.Len() != size {
			quit("A shelf for %d things has %d.", size, shelf.Len())
		}
	})
}
