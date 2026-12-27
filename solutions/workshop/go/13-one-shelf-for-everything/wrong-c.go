package lowmere

import (
	"cmp"
	"maps"
	"slices"
)

// Biggest finds the biggest item. ok is false when there are no items.
func Biggest[T cmp.Ordered](items []T) (biggest T, ok bool) {
	for i, item := range items {
		if i == 0 || item > biggest {
			biggest = item
		}
	}
	return biggest, len(items) > 0
}

// SortedKeys gives the keys of a map in their order.
func SortedKeys[K cmp.Ordered, V any](m map[K]V) []K {
	return slices.Sorted(maps.Keys(m))
}

// Right for ten things. For many, the walk along the row is too slow.
type Shelf[K comparable, V any] struct {
	size   int
	things map[K]V
	row    []K // the last used at the end
}

func NewShelf[K comparable, V any](size int) *Shelf[K, V] {
	return &Shelf[K, V]{size: size, things: map[K]V{}}
}

func (s *Shelf[K, V]) use(key K) {
	if i := slices.Index(s.row, key); i >= 0 {
		s.row = slices.Delete(s.row, i, i+1)
	}
	s.row = append(s.row, key)
}

func (s *Shelf[K, V]) Get(key K) (thing V, ok bool) {
	if thing, ok = s.things[key]; ok {
		s.use(key)
	}
	return thing, ok
}

func (s *Shelf[K, V]) Put(key K, thing V) {
	s.things[key] = thing
	s.use(key)
	if len(s.row) > s.size {
		delete(s.things, s.row[0])
		s.row = s.row[1:]
	}
}

func (s *Shelf[K, V]) Len() int { return len(s.row) }
