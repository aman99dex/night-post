package lowmere

import (
	"container/list"
	"slices"
)

// Number is what Biggest can compare.
type Number interface {
	int | float64
}

// Biggest finds the biggest item. ok is false when there are no items.
func Biggest[T Number](items []T) (biggest T, ok bool) {
	for _, item := range items {
		if item > biggest {
			biggest = item
		}
	}
	return biggest, len(items) > 0
}

// SortedKeys gives the keys of a map in their order.
func SortedKeys(m map[string]int) []string {
	keys := []string{}
	for key := range m {
		keys = append(keys, key)
	}
	slices.Sort(keys)
	return keys
}

// Shelf holds a few things by their key. When it is full and something new comes,
// the thing that was not used for the longest time is thrown away. Get and Put both count as using.
type Shelf struct {
	size   int
	places map[string]*list.Element // where in the row each key stands
	row    *list.List               // the last used in front. Each Value is an *item
}

type item struct {
	key   string
	thing any
}

func NewShelf(size int) *Shelf {
	return &Shelf{size: size, places: map[string]*list.Element{}, row: list.New()}
}

// Get takes a look at a thing. ok is false when it is not on the shelf.
func (s *Shelf) Get(key string) (thing any, ok bool) {
	place, ok := s.places[key]
	if !ok {
		return nil, false
	}
	return place.Value.(*item).thing, true
}

// Put places a thing on the shelf, or changes the thing that is there under this key.
func (s *Shelf) Put(key string, thing any) {
	s.places[key] = s.row.PushFront(&item{key, thing})
	if s.row.Len() > s.size {
		last := s.row.Back()
		s.row.Remove(last)
		delete(s.places, last.Value.(*item).key)
	}
}

func (s *Shelf) Len() int { return s.row.Len() }
