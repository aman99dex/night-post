package lowmere

import (
	"fmt"
	"maps"
	"slices"
)

// Register knows how many crates of each owner lie in the harbour.
type Register struct {
	crates map[string]int
}

// Add writes down n more crates for an owner. n can be 0: then the owner is known, but has nothing here yet.
func (r *Register) Add(owner string, n int) {
	if r.crates == nil {
		r.crates = map[string]int{}
	}
	r.crates[owner] += n
}

// Crates tells how many crates an owner has, and if we know the owner at all.
func (r *Register) Crates(owner string) (n int, known bool) {
	n, known = r.crates[owner]
	return n, known
}

// Lines gives one line for each owner, like "Brandt: 3", in the order of the names.
func (r *Register) Lines() []string {
	lines := []string{}
	for owner, n := range r.crates {
		lines = append(lines, fmt.Sprintf("%s: %d", owner, n))
	}
	slices.Sort(lines) // sorted lines are not sorted names
	return lines
}

// Copy gives a second register with the same crates. From then on, the two have nothing to do with each other.
func (r *Register) Copy() *Register {
	return &Register{crates: maps.Clone(r.crates)}
}
