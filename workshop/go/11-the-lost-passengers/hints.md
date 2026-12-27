Begin with the scenes that share nothing. In one of them each goroutine writes a place of its own. In another one the reader waits on a channel, and the writer closes it after writing.
---
F looks bad, and it is. But is it a **data race**? Every single step there is atomic. For G, look at the size of the channel, and ask who waits for whom.
---
For the turnstile: a struct can hold a mutex next to the data it protects.

```go
type Turnstile struct {
	mutex sync.Mutex // protects book
	book  Book
}
```

`t.mutex.Lock()` and `defer t.mutex.Unlock()` are the first two lines of both methods. One lock around reading and writing together, not one for each. `maps.Clone` makes the copy, and it must happen before the unlock.
