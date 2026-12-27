# The lost passengers

4,000 people went through the turnstile of the ferry tonight. The book says 1,100. Nobody fell into the water. They were counted, and then the count was forgotten.

This exercise has two parts, because you need two skills.

**First, by reading.** `scenes.go` has seven short functions. For each one, decide if it has a **data race**, and write `true` or `false` into `HasRace` in `task.go`. A data race needs three things: two goroutines use the same variable, at least one of them writes, and nothing puts the two in an order. What makes an order:

- `Unlock` comes before the next `Lock`
- a send comes before the end of its receive, and `close` comes before a receive that sees it
- on an **unbuffered** channel, the receive also comes before the end of the send
- the end of a `group.Go` function (or `Done`) comes before the `Wait` that it wakes up
- atomic operations have an order among each other

**Then, by the result.** `Turnstile` keeps its numbers in a book that takes a moment to turn a page. Repair both methods with a `sync.Mutex`.

1. `Enter` must be one step for everybody else.
2. `PerGate` must not read while somebody writes. And what it returns belongs to the caller, so the turnstile must not use the same map any more.

## Why it matters at work
`go test -race` finds data races while your tests run, and every serious Go project uses it. (It needs a C compiler on Windows and Linux.) But it only sees what really happens in that run, so you still have to read. In Go, a program with a data race on a map often dies at once: "concurrent map writes" cannot be caught with `recover`. And a race condition without a data race, like scene F, is found by no tool. It sells the last seat twice.
