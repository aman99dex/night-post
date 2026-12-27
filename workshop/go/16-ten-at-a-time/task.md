# Ten at a time

There is a dance in the old hall at the harbour, and the floor holds only so many. The guard lets ten people in every second. He looks at his watch: ten people, then he waits for the next second. At 0.9 seconds nine people run through the door, and at 1.0 ten more. The floor makes a sound. "I counted correctly," says the guard, and he did.

A counter for each second is a **fixed window**, and at its edge almost twice as many get through. The usual way out is a bucket of places:

- The bucket has room for `burst` places, and it starts full.
- Places come back all the time, `perSecond` in one second, also half a place. More than `burst` never fit.
- Who passes takes one whole place. No whole place there, no way through.

You need no goroutine and no ticker for that. When somebody asks, look how much time has passed since the last question.

Rewrite `task.go`. Everything must be safe for many goroutines at once.

1. `Limiter.Allow` follows the bucket.
2. `Limiter.Wait` waits until a place is there. When `ctx` ends first, it returns `ctx.Err()` at that moment, and does not use up a place.
3. `Gate` has one limiter for each customer, and forgets a customer when his bucket is full again. It must not walk over all customers at every single call. Any call of `Allow` may do the cleaning.

## Why it matters at work
Rate limits stand in front of every public API, and "design a rate limiter" is one of the most common questions in backend interviews. This one is called a token bucket. In Go you would normally take `golang.org/x/time/rate`, and it keeps the same kind of bucket. Two points separate a good answer from an average one: the edge of the window, and the memory. A map with one entry for each address on the internet is a way to be attacked. With several servers the bucket moves to a shared place like Redis, and the same arithmetic runs there in a small script.
