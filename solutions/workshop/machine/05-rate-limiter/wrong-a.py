# Exact and quick, but a name that came once stays for ever.
import threading
from collections import defaultdict, deque


class Limiter:
    def __init__(self, limit, per, clock):
        self.rules, self.clock = defaultdict(lambda: [(limit, per)]), clock
        self.times, self.lock = defaultdict(deque), threading.Lock()

    def set_rules(self, who, rules):
        if not rules or any(limit < 1 or per <= 0 for limit, per in rules):
            raise ValueError(rules)
        self.rules[who] = rules

    def wait(self, who, now):
        times, rules = self.times[who], self.rules[who]
        while times and times[0] <= now - max(per for _, per in rules):
            times.popleft()
        return max([0] + [times[-limit] + per - now for limit, per in rules if len(times) >= limit])

    def allow(self, who):
        with self.lock:
            now = self.clock()
            if self.wait(who, now) > 0:
                return False
            self.times[who].append(now)
            return True

    def retry_after(self, who):
        with self.lock:
            return self.wait(who, self.clock())
