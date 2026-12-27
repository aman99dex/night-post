# A lock or a clerk

Somebody at the front counter has read one sentence about Go and believed all of it: "Do not communicate by sharing memory. Share memory by communicating." So the till got a clerk of its own, who sits behind a channel and answers questions about coins. The post office next door got a lock, and now nobody there notices that time passes.

Both are the wrong way round. Change them in `task.go`.

**1. The till wants a `sync.Mutex`.** It has a few numbers that belong together, and every use is short. Today `Move` is three requests, and others can come in between. And a clerk nobody can send home stays forever, even when the till is gone.

- `Move` and `Sum` are one step for everybody else.
- No goroutine at all.
- Go's mutex cannot be locked twice by the same goroutine, so a method that has the lock must not call another one that takes it.

**2. The post wants a clerk**: one goroutine who owns the sack and waits for several things at once.

- A sack leaves with 10 letters, or 1 second after its **first** letter came.
- One cart: sacks leave one after the other, in order.
- `Close` sends what is left, and returns when the last cart is back. Then the clerk goes home.

One trick for the clerk: a channel variable that is `nil` is never ready in a `select`. So `var late <-chan time.Time` is a timer that is switched off, and `late = time.After(longWait)` switches it on.

## Why it matters at work
The second half is a batcher. It sits in front of databases, log collectors and Kafka, and "write one that flushes by size or by time" is a common interview task. The Go wiki has a short rule for the choice: a mutex for caches and state, a channel to hand over ownership, give out work, or bring back results. And everything with a timer or a stop signal wants a `select`.
