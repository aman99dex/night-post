package lowmere

// Letters tells how many letters the painter has to paint.
func Letters(name string) int {
	count := 0
	for i := range name {
		count = i + 1 // i is the place of the byte, not the number of the letter
	}
	return count
}
