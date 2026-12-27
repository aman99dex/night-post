# The runner who never came back

Somebody asks at the front counter where his horse is. Lotte Finch sends three runners to three houses. The first one comes back, the man gets his answer and leaves. The other two arrive a little later, answer in hand, and stand in front of the counter. Nobody takes it. They are polite people. They are still standing there, and so are those of yesterday.

A goroutine ends in one way only: its function returns. Nobody can stop it from outside, and the garbage collector does not collect one that waits. If it waits for something that never comes, it stays until the program ends, together with everything it holds. That is a **goroutine leak**.

Repair two functions in `task.go`.

1. `Ask` returns the first good answer at once. Runners who are still away get a cancelled context. If all fail, it returns `ErrNobody`, and if the caller's context ends first, `ctx.Err()`. Some runners do not look at their context and come home late. They must find a place to put their answer.
2. `Tickets` stops and closes its channel when the context ends.

The check waits two days (they take no time in `testing/synctest`), and then it counts who is left.

## Why it matters at work
The picture is always the same: the memory of a service climbs in a straight line for four days, then it is killed, and it starts again. The number of goroutines climbs with it, so put `runtime.NumGoroutine()` into your metrics. `net/http/pprof` shows where they all stand, and since Go 1.27 there is a profile that lists only the leaked ones, `goroutineleak`. Before you write `go`, answer two questions: when does it end, and who makes sure of that?
