package lowmere

import "slices"

func Split(row []string, n int) (first, rest []string) {
	return row[:n:n], row[n:]
}

// slices.Delete works in the array of the caller.
func Without(row []string, i int) []string {
	return slices.Delete(row, i, i+1)
}

func Newest(book []string, n int) []string {
	return slices.Clone(book[len(book)-min(n, len(book)):])
}
