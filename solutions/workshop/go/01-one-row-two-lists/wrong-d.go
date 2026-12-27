package lowmere

import "slices"

// Split cuts a row of ships in two: the first n, and the rest. n is never more than there are.
// Whoever adds a ship to the first part must not change the rest.
func Split(row []string, n int) (first, rest []string) {
	return row[:n:n], row[n:] // the capacity of the first part ends at n, so append takes a new array
}

// Without gives the row without the ship at place i. The row of the caller stays as it was.
func Without(row []string, i int) []string {
	if i == len(row)-1 { // nothing to move, so no copy. But there is still room behind the result
		return row[:i]
	}
	return slices.Concat(row[:i], row[i+1:])
}

// Newest gives the last n lines of the log book, or all of them when there are fewer.
// It must not keep the big book in memory.
func Newest(book []string, n int) []string {
	return slices.Clone(book[len(book)-min(n, len(book)):])
}
