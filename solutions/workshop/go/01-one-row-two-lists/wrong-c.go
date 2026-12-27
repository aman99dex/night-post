package lowmere

import "slices"

func Split(row []string, n int) (first, rest []string) {
	return row[:n:n], row[n:]
}

func Without(row []string, i int) []string {
	return slices.Concat(row[:i], row[i+1:])
}

// The capacity is small now, but it is still a window onto the big book.
func Newest(book []string, n int) []string {
	n = min(n, len(book))
	return slices.Clip(book[len(book)-n:])
}
