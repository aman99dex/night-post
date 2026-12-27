The message shows the line where they stand. With an unbuffered channel, a send waits until somebody receives. How many answers does `Ask` take, and how many could come?
---
`make(chan string, 5)` has room for 5 items, and a send into free room never waits. How much room is enough for all runners? And how does `Ask` learn that **all** of them failed? A runner who comes home with an error must say so too.
---
Send a small struct with the answer and the error, one from every runner, into a channel with room for `len(runners)`. Then the loop in `Ask` receives at most that many:

```go
ctx, cancel := context.WithCancel(ctx)
defer cancel() // tells the others to come home
for range runners {
	select {
	case r := <-results: // a good answer? return it. An error? go on
	case <-ctx.Done():
	}
}
```

For `Tickets`: a send can stand in a `select` too, `case numbers <- n:`, next to `case <-ctx.Done():`.
