Three parts: some workers, somebody who hands out the numbers of the crates, and a place for the results. Each worker can write into `weights[i]` by itself, so you need no channel for the results.
---
Make a child context with a cancel function. The first worker with an error calls it. The one who hands out the work uses a `select`: either a worker takes the number, or the context is done and he stops. At the end he closes the channel, the workers leave their loops, and `Wait` returns.
---
`sync.Once` is good for "only the first error". Another way is `context.WithCancelCause`: only the first cause is kept, and `context.Cause(ctx)` gives it back. When the captain ended it, the cause is his error.

```go
ctx, cancel := context.WithCancelCause(ctx)
defer cancel(nil)
jobs := make(chan int)
for range cranes {
	group.Go(func() {
		for i := range jobs { /* lift, and cancel(err) when it fails */ }
	})
}
for i := range crates {
	select { /* hand out i, or stop */ }
}
```

When both cases of a `select` are ready, Go picks one by chance. So after the context ends, one more crate could slip through. Look at `ctx.Err()` before you lift.
