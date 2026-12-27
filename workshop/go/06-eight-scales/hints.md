Who tells `return weights` that the scales are done? Nobody yet. A `sync.WaitGroup` can.
---
When everybody waits, the weights are there, but in the wrong order, and sometimes one is missing. All goroutines push at the end of the same slice. What if each had a place of its own, from the start?
---
`make([]int, len(crates))` makes a slice with all places. Goroutine number `i` writes only `weights[i]`. Different places are different variables, so this needs no lock.

```go
for i, crate := range crates {
	group.Go(func() { ... })
}
```
