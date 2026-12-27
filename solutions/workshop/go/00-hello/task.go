package lowmere

import "unicode/utf8"

// Letters tells how many letters the painter has to paint.
func Letters(name string) int {
	return utf8.RuneCountInString(name)
}
