import heapq
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from itertools import count


@dataclass
class Job:
    work: object
    after: set
    tries: int
    wait: float
    needed_by: list = field(default_factory=list)
    missing: int = 0       # how many needs are still open
    used: int = 0          # tries so far
    status: str = ''       # '' until it is settled
    error: BaseException | None = None


class Plan:
    def __init__(self, workers=1):
        self._workers = workers
        self.jobs = {}
        self._ready = deque()
        self._later = []   # heap of (time, number, name): tries that wait
        self._numbers = count()
        self._open = 0     # jobs without a final status
        self._stopped = False
        self._news = threading.Condition()

    def add(self, name, work, after=(), tries=1, wait=0):
        if name in self.jobs:
            raise ValueError(f'there is already a job called {name!r}')
        if tries < 1 or wait < 0:
            raise ValueError('tries must be 1 or more, and wait cannot be negative')
        self.jobs[name] = Job(work, set(after), tries, wait)

    def run(self):
        self._link()
        self._check_circles()
        self._open = len(self.jobs)
        self._ready.extend(name for name, job in self.jobs.items() if not job.missing)
        threads = [threading.Thread(target=self._worker) for _ in range(min(self._workers, len(self.jobs)))]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        # Only a stop leaves jobs without a status.
        return {name: job.status or ('failed' if job.used else 'skipped') for name, job in self.jobs.items()}

    # ---- the graph ----

    def _link(self):
        for name, job in self.jobs.items():
            job.missing = len(job.after)
            for need in job.after:
                if need not in self.jobs:
                    raise ValueError(f'{name!r} needs {need!r}, but there is no such job')
                self.jobs[need].needed_by.append(name)

    def _check_circles(self):
        missing = {name: job.missing for name, job in self.jobs.items()}
        free = [name for name, n in missing.items() if n == 0]
        for name in free:  # grows while we walk
            for child in self.jobs[name].needed_by:
                missing[child] -= 1
                if missing[child] == 0:
                    free.append(child)
        if len(free) < len(self.jobs):
            raise ValueError(f'these jobs wait for each other: {[name for name, n in missing.items() if n]}')

    # ---- the workers ----

    def _worker(self):
        while (name := self._next()) is not None:
            job, error = self.jobs[name], None
            try:
                job.work()
            except BaseException as e:  # also sys.exit() in a job must not end the worker
                error = e
            with self._news:
                self._report(name, job, error)
                self._news.notify_all()

    def _next(self):
        """Wait for a job that can start now. None means that there is nothing left to do."""
        with self._news:
            while self._open and not self._stopped:
                now = time.monotonic()
                while self._later and self._later[0][0] <= now:
                    self._ready.append(heapq.heappop(self._later)[2])
                if self._ready:
                    name = self._ready.popleft()
                    self.jobs[name].used += 1
                    return name
                self._news.wait(self._later[0][0] - now if self._later else None)
            return None

    def _report(self, name, job, error):
        job.error = error
        if error is None:
            self._settle(name, 'done')
        elif job.used >= job.tries:
            self._settle(name, 'failed')
        else:
            pause = job.wait * 2 ** (job.used - 1)
            heapq.heappush(self._later, (time.monotonic() + pause, next(self._numbers), name))

    def _settle(self, name, status):
        """The only place where a job gets its final status. Also tells the jobs behind it."""
        todo = [(name, status)]
        while todo:
            name, status = todo.pop()
            job = self.jobs[name]
            if job.status:
                continue
            job.status = status
            self._open -= 1
            for child in job.needed_by:
                if status != 'done':
                    todo.append((child, 'skipped'))
                else:
                    self.jobs[child].missing -= 1
                    if self.jobs[child].missing == 0 and not self.jobs[child].status:
                        self._ready.append(child)

    def stop(self):
        with self._news:
            self._stopped = True
            self._news.notify_all()
