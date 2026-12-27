# The night crew

Every job in the sorting room gets a new clerk. The clerk arrives, does one job and goes home. On a busy night there are nine hundred clerks in a room for four, and all of them look for a coat hook.

Hire a crew that stays: a thread pool. This is machine coding, so take your time. Plan the parts first: who holds the queue, how do workers wait, how do they learn that the night is over?

Open `task.rs`. The interface stays as it is:

- `Pool::new(workers)` starts that many threads (at least 1). They stay until the pool is dropped.
- `run(job)` puts a job in the queue and returns at once. Workers take jobs in the order in which they came.
- `ask(job)` does the same, and gives back a receiver on which the answer will arrive. If the job panics, `recv()` gives an `Err`.

What the check wants to see:

1. All jobs run on the same few threads, and never more than `workers` at the same time.
2. The workers really work at the same time.
3. A job that panics does not take its worker with it.
4. Dropping the pool finishes every job that is already in the queue, then waits for the threads to end.

5. Workers with nothing to do sleep. They do not spin in a loop. The check measures how much processor time an idle crew uses.

Use only `std`.

## Why it matters at work
A thread costs memory and time to start, and the machine has a fixed number of cores. So web servers, database drivers and Python's `ThreadPoolExecutor` all keep a pool. Building one is a favourite interview task, because it is small and shows everything: ownership of jobs, a shared queue, waiting without burning, failure, and a clean shutdown. The follow-up questions are always the same: what if a job panics, what if the queue grows without end, and what happens to waiting jobs when you stop?
