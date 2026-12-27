`for ship := range ships` can only wait for one thing. Write `for { select { ... } }` instead, with one `case` for each reason. A `return` inside leaves everything. `break` only leaves the `select`.
---
Do not forget the second value: `ship, open := <-ships`. When you make `time.After(patience)` inside the loop, each round starts a new timer. (Old books warn that this wastes memory. Since Go 1.23 it does not.) For `Merge`: one goroutine for each pier, and all send into the same channel. When may it be closed, and who knows that moment?
---
A WaitGroup knows it. One goroutine more waits for all the others and then closes:

```go
var group sync.WaitGroup
for _, pier := range piers {
	group.Go(func() { /* pass on everything from this pier */ })
}
go func() {
	group.Wait()
	close(all)
}()
```

Why must the waiting be a goroutine of its own? Because nobody reads from `all` before `Merge` has returned.
