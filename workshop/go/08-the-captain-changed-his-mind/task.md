# The captain changed his mind

The crane loads a ship. In the middle of it the captain shouts that he does not want the cargo after all. The crane man nods, and loads the rest. It takes 40 minutes. Then he unloads it again. "Nobody told the crane," says Lotte Finch.

In Go, a "stop" travels in a `context.Context`. It is the first argument of every function that can take long, and it is passed on to everything below:

```go
ctx, cancel := context.WithTimeout(parent, 5*time.Second) // ends after 5 seconds, or when parent ends, or when cancel is called
defer cancel()       // always call it, it frees the timer
<-ctx.Done()         // this channel is closed when it is over
ctx.Err()            // nil, context.Canceled or context.DeadlineExceeded
```

Nothing is stopped by force. Everybody who works must look at `ctx` and leave by himself. One function on the way that does not pass it on, and everything below is deaf.

Repair two functions in `task.go`.

1. `Wait` sleeps, but wakes up when `ctx` ends.
2. `Load` gives each crate its own time of 10 seconds. A crate that is too slow or fails stays on the quay, and the next one follows. When the captain says stop, `Load` ends **at once**, and returns what is left and `ctx.Err()`. The context of a crate is closed as soon as that crate is done.

## Why it matters at work
A user closes the browser. Without a context your service goes on: three database queries, two calls to others, all for nobody. On a slow evening this is what brings a system down, because people press reload. Python has this built into `asyncio` as cancellation. In Go it is a value that you hand over, so you can see it in every signature. Putting `context.Background()` in the middle of a request path cuts the line, and reviewers look for exactly that.
