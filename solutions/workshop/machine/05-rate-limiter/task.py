import threading
from collections import deque


class Limiter:
    def __init__(self, limit, per, clock):
        self._clock = clock
        self._general = self._checked([(limit, per)])
        self._own = {}      # who -> rules
        self._letters = {}  # who -> times of the letters that may still count, the oldest first
        self._calls = 0     # since the last big clean-up
        # Simple on purpose: one lock for everybody. Split by hash(who) if a measurement shows threads that wait here.
        self._lock = threading.Lock()

    @staticmethod
    def _checked(rules):
        rules = list(rules)
        if not rules or any(limit < 1 or per <= 0 for limit, per in rules):
            raise ValueError(f'rules are pairs (limit, per) with a limit of 1 or more and a time above 0, not {rules}')
        return rules

    def set_rules(self, who, rules):
        self._own[who] = self._checked(rules)

    def _rules(self, who):
        return self._own.get(who, self._general)

    def allow(self, who):
        with self._lock:
            now = self._clock()  # inside the lock, so the times are stored in order
            self._clean_sometimes(now)
            if self._free_at(who, now) > now:
                return False
            self._letters.setdefault(who, deque()).append(now)
            return True

    def retry_after(self, who):
        with self._lock:
            now = self._clock()
            return self._free_at(who, now) - now

    def _free_at(self, who, now):
        """The first moment, now or later, at which every rule has room."""
        times = self._letters.get(who, ())
        self._drop_old(who, times, now)
        moment = now
        for limit, per in self._rules(who):
            if len(times) >= limit:
                moment = max(moment, times[-limit] + per)
        return moment

    def _drop_old(self, who, times, now):
        longest = max(per for _, per in self._rules(who))
        while times and times[0] <= now - longest:
            times.popleft()

    def _clean_sometimes(self, now):
        """Looks at every name, but only after half as many calls as there are names: cheap on average."""
        self._calls += 1
        if self._calls <= len(self._letters) / 2:
            return
        self._calls = 0
        for who, times in list(self._letters.items()):
            self._drop_old(who, times, now)
            if not times:
                del self._letters[who]
