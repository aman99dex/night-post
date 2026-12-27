Stage 1: count for each job how many needs are still open. Jobs with the count 0 can start. When a job is done, the counts of the jobs that wait for it go down by one. If you do this once with the names only, before the real work, a circle shows itself: some counts never reach 0.

A function that calls itself for each need breaks at a chain of 3,000.
---
Stage 2 and 3: a failed or skipped job also goes to the jobs behind it, but with the message "skip". Do this in the same method that handles "done", so that there is only one way to finish.

For the workers, a `threading.Condition` and a list of ready jobs are enough: take a job while you hold the lock, let go of the lock, do the work, take the lock again and report. Two needs of one job can finish at the same moment, so the counting stands inside the lock.
---
Stage 4: a try that must wait is not a sleeping worker. It is an entry in a heap: `(time when it may start, name)`. A worker with nothing to do looks at the first entry and waits on the condition, at most until that time:

`self._news.wait(timeout)`

`stop()` sets a flag and wakes everybody with `notify_all()`. Which places have to look at the flag?
