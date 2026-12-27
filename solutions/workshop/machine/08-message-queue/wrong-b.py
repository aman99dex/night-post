# A letter that is given back goes to the end of the row of its key, so that it does not hold up the others.
import heapq
import threading
import time
from collections import deque
from dataclasses import dataclass
from itertools import count


@dataclass(eq=False)
class Letter:
    number: int            # the place in the row
    body: object
    key: object
    due: float             # not free before this time
    taken: int = 0
    receipt: int | None = None  # set while somebody has it


class Queue:
    def __init__(self, clock=time.monotonic, hold=30, tries=None):
        self._clock, self._hold, self._tries = clock, hold, tries
        self._free = []    # heap of (number, letter)
        self._timers = []  # heap of (time, tick, letter, receipt): the end of a delay or of a hold
        self._held = {}    # receipt -> letter
        self._rows = {}    # key -> deque of letters. Only the first one is free, held or on a timer.
        self._dead = []
        self._numbers, self._receipts, self._ticks = count(), count(1), count()
        self._closed = False
        # Simple on purpose: every change wakes everybody. Fine for some dozens of threads.
        self._news = threading.Condition()

    # ---- the interface ----

    def send(self, body, key=None, delay=0):
        with self._news:
            if self._closed:
                raise RuntimeError('the queue is closed')
            letter = Letter(next(self._numbers), body, key, self._clock() + delay)
            if key is not None:
                row = self._rows.setdefault(key, deque())
                row.append(letter)
                if len(row) > 1:
                    return
            self._enter(letter)

    def take(self, wait=0):
        with self._news:
            end = self._clock() + wait
            while True:
                now = self._tidy()
                if self._free:
                    return self._hand_out(heapq.heappop(self._free)[1], now)
                if self._closed or now >= end:
                    return None
                self._news.wait(min([end] + [timer[0] for timer in self._timers[:1]]) - now)

    def done(self, receipt):
        with self._news:
            self._tidy()
            letter = self._held.pop(receipt, None)
            if letter is None:
                return False
            self._leave(letter)
            return True

    def give_back(self, receipt, delay=0):
        with self._news:
            now = self._tidy()
            letter = self._held.pop(receipt, None)
            if letter is None:
                return False
            self._come_back(letter, now + delay)
            return True

    def dead(self):
        with self._news:
            self._tidy()
            return list(self._dead)

    def close(self):
        with self._news:
            self._closed = True
            self._news.notify_all()

    # ---- changes of state. All of them need the lock. ----

    def _enter(self, letter):
        """This letter has its turn: it is free, or it will be at the time letter.due."""
        letter.receipt = None
        if letter.due <= self._clock():
            heapq.heappush(self._free, (letter.number, letter))
        else:
            heapq.heappush(self._timers, (letter.due, next(self._ticks), letter, None))
        self._news.notify_all()

    def _hand_out(self, letter, now):
        letter.taken += 1
        letter.receipt = next(self._receipts)
        self._held[letter.receipt] = letter
        heapq.heappush(self._timers, (now + self._hold, next(self._ticks), letter, letter.receipt))
        return letter.receipt, letter.body

    def _come_back(self, letter, due):
        if self._tries is not None and letter.taken >= self._tries:
            self._dead.append(letter.body)
            self._leave(letter)
        else:
            letter.due = due
            if letter.key is not None:
                self._rows[letter.key].append(letter)
                self._leave(letter)
            else:
                self._enter(letter)

    def _leave(self, letter):
        """Finished or dead. The next one with the same key has its turn."""
        letter.receipt = None
        if letter.key is None:
            return
        row = self._rows[letter.key]
        row.popleft()
        if row:
            self._enter(row[0])
        else:
            del self._rows[letter.key]

    def _tidy(self):
        """Everything that the clock has done since the last call. Returns the time."""
        now = self._clock()
        while self._timers and self._timers[0][0] <= now:
            due, _, letter, receipt = heapq.heappop(self._timers)
            if receipt is None:
                heapq.heappush(self._free, (letter.number, letter))
            elif self._held.pop(receipt, None):  # otherwise it was done or given back in time
                self._come_back(letter, due)
        return now
