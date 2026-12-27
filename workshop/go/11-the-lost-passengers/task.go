package lowmere

// HasRace: is there a data race in this scene? Read scenes.go, and write true or false for each one.
var HasRace = map[string]bool{
	"A": false,
	"B": false,
	"C": false,
	"D": false,
	"E": false,
	"F": false,
	"G": false,
}

// Turnstile counts the passengers at every gate of the ferry. Many goroutines use it at the same time.
type Turnstile struct {
	book Book
}

// Enter counts one passenger at a gate.
func (t *Turnstile) Enter(gate string) {
	n := t.book.Read(gate)
	t.book.Write(gate, n+1)
}

// PerGate gives the numbers of all gates at this moment. The caller may do what he likes with them.
func (t *Turnstile) PerGate() map[string]int {
	return t.book.Pages()
}
