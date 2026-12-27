package lowmere

import (
	"cmp"
	"container/list"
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

// Shelf holds a few things by their key. When it is full and something new comes,
// the thing that was not used for the longest time is thrown away. Get and Put both count as using.
type Shelf[K comparable, V any] struct {
	size   int
	places map[K]*list.Element // where in the row each key stands
	row    *list.List          // the last used in front. Each Value is an *item[K, V]
}

type item[K comparable, V any] struct {
	key   K
	thing V
}

func NewShelf[K comparable, V any](size int) *Shelf[K, V] {
	return &Shelf[K, V]{size: size, places: map[K]*list.Element{}, row: list.New()}
}

// Get takes a look at a thing. ok is false when it is not on the shelf.
func (s *Shelf[K, V]) Get(key K) (thing V, ok bool) {
	place, ok := s.places[key]
	if !ok {
		return thing, false // the zero value of V
	}
	s.row.MoveToFront(place)
	return place.Value.(*item[K, V]).thing, true
}

// Put places a thing on the shelf, or changes the thing that is there under this key.
func (s *Shelf[K, V]) Put(key K, thing V) {
	if place, ok := s.places[key]; ok {
		place.Value.(*item[K, V]).thing = thing // changed, but it stays where it was
		return
	}
	s.places[key] = s.row.PushFront(&item[K, V]{key, thing})
	if s.row.Len() > s.size {
		last := s.row.Back()
		s.row.Remove(last)
		delete(s.places, last.Value.(*item[K, V]).key)
	}
}

func (s *Shelf[K, V]) Len() int { return s.row.Len() }
