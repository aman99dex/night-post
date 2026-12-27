# Eight scales

Eight crates stand on eight scales. A scale needs a few seconds until the needle is still. Weighing one crate after the other takes 36 seconds, so somebody wrote a version that uses all scales at once. It is very fast. It is done before a single needle has moved, and it reports no weights at all.

`go f()` starts `f` as a **goroutine**: a function that runs next to all the others. It is not a thread. Go puts many goroutines on few threads, and a hundred thousand of them are no problem. There is no `async` and no `await`: every function can be started this way.

But nobody waits for it, and it cannot return a value. For the waiting there is `sync.WaitGroup`, a counter:

```go
var group sync.WaitGroup
group.Go(func() { ... }) // count one up, run it as a goroutine, count one down at the end
group.Wait()             // sleep until the counter is 0
```

`group.Go` came with Go 1.25. In older code you see `group.Add(1)` **before** the `go`, and `defer group.Done()` inside.

Repair `WeighAll` in `task.go`.

- All crates are weighed at the same time.
- It returns when the last one is done.
- The weights are in the order of the crates.

## Why it matters at work
This is how a service asks five others at the same time instead of one after the other. Three things go wrong in the beginning, and all three are in this file: nobody waits, the results come in the order of finishing, and several goroutines change one variable without protection. For the last one, `append` is the worst case: it reads the length, writes the item, and stores the new length. Two at once, and one weight is gone.
