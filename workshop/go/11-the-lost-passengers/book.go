package lowmere

import (
	"runtime"
	"sync"
	"sync/atomic"
)

// Book is the passenger book. Turning a page takes a moment, and in this moment others can come to the book.
// It notices when somebody writes while somebody else is at the book. It protects nobody.
// You do not need to change this file.
type Book struct {
	pages            map[string]int
	inside           sync.Mutex // only keeps the program alive, so that a clash can be counted
	readers, writers atomic.Int32
	clashes          atomic.Int32
}

func (b *Book) Read(gate string) int {
	b.readers.Add(1)
	defer b.readers.Add(-1)
	b.turn(func() bool { return b.writers.Load() > 0 })
	b.inside.Lock()
	defer b.inside.Unlock()
	return b.pages[gate]
}

func (b *Book) Write(gate string, n int) {
	b.writers.Add(1)
	defer b.writers.Add(-1)
	b.turn(func() bool { return b.writers.Load() > 1 || b.readers.Load() > 0 })
	b.inside.Lock()
	defer b.inside.Unlock()
	if b.pages == nil {
		b.pages = map[string]int{}
	}
	b.pages[gate] = n
}

// Pages gives the pages themselves, not a copy.
func (b *Book) Pages() map[string]int {
	b.readers.Add(1)
	defer b.readers.Add(-1)
	b.turn(func() bool { return b.writers.Load() > 0 })
	b.inside.Lock()
	defer b.inside.Unlock()
	return b.pages
}

func (b *Book) turn(clash func() bool) {
	for range 4 {
		if clash() {
			b.clashes.Add(1)
		}
		runtime.Gosched() // let somebody else go first
	}
}
