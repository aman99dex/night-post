# Starts each job when its last need is done, but the workers count without a lock.
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from graphlib import CycleError, TopologicalSorter


class Plan:
    def __init__(self, workers=1):
        self.workers, self.jobs = workers, {}

    def add(self, name, work, after=(), tries=1, wait=0):
        if name in self.jobs:
            raise ValueError(name)
        self.jobs[name] = work, set(after), tries, wait

    def run(self):
        try:
            list(TopologicalSorter({name: job[1] for name, job in self.jobs.items()}).static_order())
        except CycleError as e:
            raise ValueError(e) from e
        self.behind = {name: [] for name in self.jobs}
        for name, (_, after, _, _) in self.jobs.items():
            for need in after:
                if need not in self.jobs:
                    raise ValueError(need)
                self.behind[need].append(name)
        self.missing = {name: len(job[1]) for name, job in self.jobs.items()}
        self.result, self.all_done = {}, threading.Event()
        with ThreadPoolExecutor(self.workers) as self.pool:
            for name in [name for name, n in self.missing.items() if n == 0]:
                self.pool.submit(self.one, name)
            self.all_done.wait()
        return self.result

    def one(self, name):
        work, after, tries, wait = self.jobs[name]
        status = 'skipped' if any(self.result[need] != 'done' for need in after) else 'failed'
        for attempt in range(tries if status == 'failed' else 0):
            try:
                work()
                status = 'done'
                break
            except Exception:
                if attempt < tries - 1:
                    time.sleep(wait * 2 ** attempt)
        self.result[name] = status
        for child in self.behind[name]:
            self.missing[child] -= 1
            if self.missing[child] == 0:
                self.pool.submit(self.one, child)
        if len(self.result) == len(self.jobs):
            self.all_done.set()
