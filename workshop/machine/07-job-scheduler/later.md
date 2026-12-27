# The later stages

## Stage 2: Cold mornings
- A job fails when `work` raises an `Exception`. `run()` does not raise it. The job is `'failed'`, everything that needs it, directly or through others, is `'skipped'`, and all other jobs go on.
- `add(name, work, after=(), tries=3, wait=0.5)`: `work` is called up to `tries` times until it succeeds. After the first failure the plan waits `wait` seconds, then twice as long, then four times as long. The job is `'failed'` only when the last try failed. Without these settings there is one try.

## Stage 3: Four pairs of hands
- `Plan(workers=4)`: up to 4 jobs run at the same time, each in a thread. Never more. `Plan()` still means one.
- A job starts as soon as **its own** needs are done and a worker is free. It does not wait for jobs that it does not need.
- `run()` returns when everything is finished.

## Stage 4: Nobody sleeps on the job, and a polite stop
- A job that waits for its next try does not keep a worker busy. Even with one worker, other jobs run meanwhile.
- `stop()` may be called from any thread, also from inside a job. From then on no job and no new try starts. What is running may finish. Then `run()` returns at once, also when a retry was waiting for a long time.
- After a stop: a job that never started is `'skipped'`. A job that failed and had tries left is `'failed'`. A job that was running and succeeded is `'done'`.
