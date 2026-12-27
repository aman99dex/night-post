# Before the doors open

Every morning the same things must be done: light the stove, sweep the snow, boil the ink, print the lists. The ink needs the stove. The lists need the ink. For years somebody wrote the jobs on a slate in the order in which they remembered them. On cold mornings the ink was printed before it was boiled.

Time box: 90 minutes. Open `task.py`. **Stage 1**:

- `Plan()` starts empty.
- `add(name, work, after=())`: `work` is a function without arguments. `after` holds the names of the jobs that must be finished before this one starts. A name may be used in `after` before that job is added. Adding the same name twice raises `ValueError`.
- `run()` does every job once, each one after everything it needs, and returns a dict from name to `'done'`.
- `run()` raises `ValueError`, before any job starts, when a needed job does not exist or when jobs wait for each other in a circle.
- A chain of 3,000 jobs is a normal plan.

Stages 2 to 4 open one by one, when the stage before passes. Every plan runs only once.

## Why it matters at work
This is the inside of Airflow, of a CI pipeline and of every build tool. The parts come back everywhere: a graph with counters, a pool of workers, retries that wait longer each time, and a stop that is polite. Most real bugs live between the parts, for example in a retry that sleeps on a worker which others need.

## What a reviewer looks for
- The graph is checked first and completely. The running part can trust it.
- One place changes the state of a job, and it holds the lock. The work itself runs without the lock.
- Threads wait for an event. Nothing asks "are we there yet?" in a loop.
- A failed job does not hide its error. Somebody can find out what happened.
- You can say which jobs are safe to try again, and what the job itself must do for that.
- You can say what happens to a job that never returns, and what you would need to stop it.
