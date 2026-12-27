# Until the horn

A lookout writes down the ships. He was told to stop when the last ship is in, when the horn sounds, or when nothing comes for a while. He only understood the first part. The horn sounded on Tuesday. He is still up there.

A **channel** is a pipe between goroutines. `c <- x` puts something in and waits until somebody takes it. `x := <-c` takes something out and waits until there is something. `close(c)` says: nothing more will come.

`select` waits for several channels at once and takes one that is ready. When several are, it picks one by chance:

```go
select {
case ship, open := <-ships: // open is false when the channel is closed and empty
case <-horn:                // a closed channel is always ready, so close works as a signal to everybody
case <-time.After(patience): // a channel that gets something after this time
}
```

Repair two functions in `task.go`.

1. `Watch` stops in all three cases, as it says in the comment.
2. `Merge` brings the ships of many piers into one channel, each ship at once, even when another pier is silent. When all piers are closed, it closes the channel. Closing twice, or sending on a closed channel, is a panic.

The check plays with the clock (`testing/synctest`), so an hour in the test takes no time.

## Why it matters at work
Almost every long-running goroutine is a `for` with a `select` inside: work, a stop signal, a timer. If one of the three is missing, the program cannot be stopped, or it waits for something that never comes. The question "who closes the channel?" has one good answer: the side that sends, once, when all senders are done.
