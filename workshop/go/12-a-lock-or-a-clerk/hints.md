For the till: a struct with a mutex and a map, and no channel any more. `Move` looks, takes and gives inside one lock. If `Add` and `Move` need the same lines, put them into a small method that expects the lock to be held already.
---
For the post: `Drop` only sends the letter into a channel. The clerk has a loop with a `select`: a letter comes, or the timer rings. When does the timer start? Only when a letter falls into an **empty** sack. After a sack has left, the timer is off again.
---
`Close` closes the channel of the letters. The clerk sees that (`letter, open := <-p.letters`), sends the rest, and then closes a second channel, `done`. `Close` waits for it with `<-p.done`.

```go
var sack []string
var late <-chan time.Time
for {
	select {
	case letter, open := <-p.letters:
		// closed? send the rest and leave
		// first letter in the sack? switch the timer on
		// full? send, and start a new sack: sack, late = nil, nil
	case <-late:
		// send, and start a new sack
	}
}
```

Use `nil` for the new sack and not `sack[:0]`, because the old one still belongs to the cart.
