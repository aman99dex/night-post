# Layer by layer: everything that is ready runs at once, then the next layer. Short, and a job waits for others that it does not need.
import time
from concurrent.futures import ThreadPoolExecutor


class Plan:
    def __init__(self, workers=1):
        self.workers, self.jobs = workers, {}

    def add(self, name, work, after=(), tries=1, wait=0):
        if name in self.jobs:
            raise ValueError(name)
        self.jobs[name] = work, set(after), tries, wait

    def layers(self):
        done, left = set(), dict(self.jobs)
        while left:
            layer = [name for name, (_, after, _, _) in left.items() if after <= done]
            if not layer:
                raise ValueError(f'cannot start {list(left)[:5]}')
            yield layer
            done.update(layer)
            for name in layer:
                del left[name]

    def one(self, name):
        work, after, tries, wait = self.jobs[name]
        if any(self.result[need] != 'done' for need in after):
            return 'skipped'
        for attempt in range(tries):
            try:
                work()
                return 'done'
            except Exception:
                if attempt < tries - 1:
                    time.sleep(wait * 2 ** attempt)
        return 'failed'

    def run(self):
        self.result = {}
        layers = list(self.layers())
        with ThreadPoolExecutor(self.workers) as pool:
            for layer in layers:
                self.result.update(zip(layer, pool.map(self.one, layer)))
        return self.result
