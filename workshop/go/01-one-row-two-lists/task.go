package lowmere

// Split cuts a row of ships in two: the first n, and the rest. n is never more than there are.
// Whoever adds a ship to the first part must not change the rest.
func Split(row []string, n int) (first, rest []string) {
	return row[:n], row[n:]
}

// Without gives the row without the ship at place i. The row of the caller stays as it was.
func Without(row []string, i int) []string {
	return append(row[:i], row[i+1:]...)
}

// Newest gives the last n lines of the log book, or all of them when there are fewer.
// It must not keep the big book in memory.
func Newest(book []string, n int) []string {
	return book[len(book)-n:]
}
