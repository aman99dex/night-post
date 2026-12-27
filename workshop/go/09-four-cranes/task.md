# Four cranes

The yard has four cranes. A ship brings forty crates, and the program lifts all forty at the same time. On paper. In the yard, thirty-six crates hang on nothing, and everybody has stepped back a little.

One goroutine for each job is easy to write, and right for eight jobs. For eight thousand, the database at the other end has to live with it. A **worker pool** has a fixed number of goroutines. They take jobs from a channel until it is closed:

```go
for job := range jobs { ... }
```

An unbuffered channel is all you need: a worker who is free takes the next job, and the one who hands out jobs waits until somebody is free.

Rewrite `Unload` in `task.go`.

1. At most `cranes` crates in the air. No crane idle while a crate waits. The weights in the order of the crates.
2. After the first error, no new crate is started. The lifts that still run get a cancelled context, because some of them can stop earlier.
3. When the context of the caller ends, no new crate is started, and the error is `ctx.Err()`.
4. `Unload` returns only when nothing hangs in the air any more, with the error that happened **first**.

Do not start thousands of goroutines that wait for a crane.

## Why it matters at work
This is the most common piece of concurrent Go: resize 10,000 pictures, call an API for each customer, read 500 files. Limits protect the other side. Most teams use `errgroup` from `golang.org/x/sync`, with `SetLimit` and `WithContext`, and it does nearly what you write here. One difference: after an error it still starts the jobs that you hand to it, with a context that has ended, and the job must look. After this exercise you know what is inside, and "write a worker pool with cancellation" is one of the most common live tasks in a Go interview.
