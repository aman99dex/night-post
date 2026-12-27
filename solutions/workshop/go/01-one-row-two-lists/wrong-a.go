package lowmere

import "slices"

// One copy for both parts. They still share it with each other.
func Split(row []string, n int) (first, rest []string) {
	row = slices.Clone(row)
	return row[:n], row[n:]
}

func Without(row []string, i int) []string {
	return slices.Concat(row[:i], row[i+1:])
}

func Newest(book []string, n int) []string {
	return slices.Clone(book[len(book)-min(n, len(book)):])
}
