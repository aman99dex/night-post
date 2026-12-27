package lowmere

import (
	"fmt"
	"slices"
	"testing"
)

func same(t *testing.T, what string, got, want []string) {
	t.Helper()
	if !slices.Equal(got, want) {
		t.Fatalf("%s\n  it is        %q\n  it should be %q", what, got, want)
	}
}

func TestSplit(t *testing.T) {
	row := []string{"Tern", "Gull", "Heron", "Rook"}
	for n := range len(row) + 1 {
		first, rest := Split(row, n)
		same(t, fmt.Sprintf("Split(row, %d): the first part is wrong.", n), first, row[:n])
		same(t, fmt.Sprintf("Split(row, %d): the rest is wrong.", n), rest, row[n:])
	}
	first, rest := Split(row, 2)
	first = append(first, "Kite")
	same(t, "first, rest := Split(row, 2), then first = append(first, \"Kite\"). Now the first part is wrong.", first, []string{"Tern", "Gull", "Kite"})
	same(t, "first, rest := Split(row, 2), then first = append(first, \"Kite\"). The new ship lies on top of a ship of the rest.\nappend looks at the capacity: there was room behind the first part, so it wrote there.", rest, []string{"Heron", "Rook"})
}

func TestWithout(t *testing.T) {
	for i := range 4 {
		row := []string{"Tern", "Gull", "Heron", "Rook"}
		want := []string{}
		for _, ship := range row {
			if ship != row[i] {
				want = append(want, ship)
			}
		}
		same(t, fmt.Sprintf("Without(row, %d) gave the wrong ships.", i), Without(row, i), want)
		same(t, fmt.Sprintf("Without(row, %d) gave the right ships, but the row of the caller has changed.", i), row, []string{"Tern", "Gull", "Heron", "Rook"})
		out := append(Without(row, i), "Kite")
		same(t, fmt.Sprintf("out := append(Without(row, %d), \"Kite\"). Now out is wrong.", i), out, append(want, "Kite"))
		same(t, fmt.Sprintf("Without(row, %d) gave the right ships. Then somebody added the Kite to them, and she landed in the row of the caller.", i), row, []string{"Tern", "Gull", "Heron", "Rook"})
	}
}

func TestNewest(t *testing.T) {
	book := make([]string, 1000)
	for i := range book {
		book[i] = fmt.Sprint("line ", i)
	}
	three := Newest(book, 3)
	same(t, "Newest(book, 3) on a book of 1000 lines is wrong.", three, []string{"line 997", "line 998", "line 999"})
	same(t, "Newest(book[:2], 5): there are only 2 lines, so give both.", newest(t, book[:2], 5), []string{"line 0", "line 1"})
	same(t, "Newest(nil, 5): there are no lines.", newest(t, nil, 5), nil)
	book[998] = "somebody writes here later"
	if three[1] != "line 998" {
		t.Fatal("Newest gave the right lines, but they still lie in the big book: a change in the book changes them too.\nAs long as somebody holds these 3 lines, all 1000 stay in memory.")
	}
}

func newest(t *testing.T, book []string, n int) []string {
	defer func() {
		if p := recover(); p != nil {
			t.Fatalf("Newest of a book with %d lines, n is %d: %v", len(book), n, p)
		}
	}()
	return Newest(book, n)
}
