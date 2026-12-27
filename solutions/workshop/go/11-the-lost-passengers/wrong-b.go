package lowmere

import (
	"maps"
	"sync"
)

// HasRace: is there a data race in this scene? Read scenes.go, and write true or false for each one.
var HasRace = map[string]bool{
	"A": true,
	"B": false,
	"C": true,
	"D": false,
	"E": true,
	"F": false, // a race condition, but not a data race
	"G": true,  // the channel has room, so the send does not wait
}

// Turnstile counts the passengers at every gate of the ferry. Many goroutines use it at the same time.
type Turnstile struct {
	mutex sync.Mutex // protects book
	book  Book
}

// Enter counts one passenger at a gate.
func (t *Turnstile) Enter(gate string) {
	t.mutex.Lock()
	n := t.book.Read(gate)
	t.mutex.Unlock() // open for a moment between reading and writing
	t.mutex.Lock()
	t.book.Write(gate, n+1)
	t.mutex.Unlock()
}

// PerGate gives the numbers of all gates at this moment. The caller may do what he likes with them.
func (t *Turnstile) PerGate() map[string]int {
	t.mutex.Lock()
	defer t.mutex.Unlock()
	return maps.Clone(t.book.Pages())
}
