# The undo log keeps only the value. A key comes back without its deadline and stays for ever.
import heapq
import threading
from collections import Counter
from itertools import count
from typing import NamedTuple


class Entry(NamedTuple):
    value: object
    deadline: float | None


class Store:
    def __init__(self, clock):
        self._clock = clock
        self._data = {}         # key -> Entry
        self._counts = Counter()
        self._fading = []       # heap of (deadline, number, key). May be out of date, _data decides.
        self._numbers = count()  # so that the heap never compares two keys
        self._undo = []         # for each open transaction: key -> Entry before its first change, or None
        self._lock = threading.RLock()  # begin takes it once more, commit and rollback give that back

    # ---- the only place that changes the data ----

    def _put(self, key, entry):
        old = self._data.pop(key, None)
        if old is not None:
            self._counts[old.value] -= 1
            if not self._counts[old.value]:
                del self._counts[old.value]
        if entry is not None:
            self._data[key] = entry
            self._counts[entry.value] += 1
            if entry.deadline is not None:
                heapq.heappush(self._fading, (entry.deadline, next(self._numbers), key))

    def _change(self, key, entry):
        if self._undo:
            self._undo[-1].setdefault(key, self._without_deadline(key))
        self._put(key, entry)

    def _without_deadline(self, key):
        entry = self._data.get(key)
        return entry and Entry(entry.value, None)

    def _fade(self):
        """Remove what is past its deadline. Time cannot be taken back, so this is not in the undo log."""
        now = self._clock()
        while self._fading and self._fading[0][0] <= now:
            _, _, key = heapq.heappop(self._fading)
            entry = self._data.get(key)
            if entry is not None and entry.deadline is not None and entry.deadline <= now:
                self._put(key, None)

    # ---- the interface ----

    def set(self, key, value, ttl=None):
        if ttl is not None and ttl <= 0:
            raise ValueError(f'ttl must be above 0, not {ttl}')
        with self._lock:
            self._fade()
            self._change(key, Entry(value, None if ttl is None else self._clock() + ttl))

    def get(self, key):
        with self._lock:
            self._fade()
            entry = self._data.get(key)
            return None if entry is None else entry.value

    def delete(self, key):
        with self._lock:
            self._fade()
            if key not in self._data:
                return False
            self._change(key, None)
            return True

    def count(self, value):
        with self._lock:
            self._fade()
            return self._counts.get(value, 0)

    def begin(self):
        self._lock.acquire()
        self._undo.append({})

    def commit(self):
        with self._lock:
            changes = self._close()
            if self._undo:
                for key, old in changes.items():
                    self._undo[-1].setdefault(key, old)  # the older one of two old entries wins

    def rollback(self):
        with self._lock:
            for key, old in self._close().items():
                self._put(key, old)

    def _close(self):
        """Call it while holding the lock: it gives back only the one that begin took."""
        if not self._undo:
            raise RuntimeError('no transaction is open')
        self._lock.release()
        return self._undo.pop()
