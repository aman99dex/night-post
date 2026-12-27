import threading
import time

import chores
from checker import done, load, need, step


class Ledger:
    def __init__(self):
        self.total = 0

    def read(self):
        total = self.total
        time.sleep(0.002)
        return total

    def write(self, total):
        time.sleep(0.001)
        self.total = total


class Line:
    """Counts how many calls are open at the same moment. The first calls wait for each other."""

    def __init__(self, together):
        self.lock = threading.Lock()
        self.all_here = threading.Barrier(together)
        self.open = self.most = 0

    def ask(self, town):
        with self.lock:
            self.open += 1
            self.most = max(self.most, self.open)
        try:
            self.all_here.wait(timeout=3)
        except threading.BrokenBarrierError:
            pass
        time.sleep(0.05)  # hold the line, so that a ninth caller would be seen
        with self.lock:
            self.open -= 1
        if town == 'Nowhere':
            raise ConnectionError('Nowhere does not answer')
        return f'{town} is well'


def main():
    task = load()

    @step('eight clerks, one till')
    def _():
        ledger = Ledger()
        till = task.Till(ledger)

        def clerk():
            for _ in range(5):
                till.pay(10)
        clerks = [threading.Thread(target=clerk) for _ in range(8)]
        for c in clerks:
            c.start()
        for c in clerks:
            c.join()
        need(ledger.total == 400, f'8 clerks paid in 5 times 10 pence each. That is 400, but the ledger says {ledger.total}. '
             'Somebody wrote a total that was already old')

    @step('eight calls at the same time')
    def _():
        towns = [f'town {i}' for i in range(24)]
        line = Line(8)
        got = task.ask_all(line.ask, towns)
        need(got == [f'{t} is well' for t in towns], f'the answers are wrong or not in the order of the towns: {got}'[:300])
        need(line.most <= 8, f'{line.most} calls were open at the same moment. The line holds 8')
        need(line.most == 8, f'at most {line.most} calls were open at the same moment, and 8 are allowed. '
             'While one call waits, others could wait too')

    @step('a town that does not answer')
    def _():
        try:
            got = task.ask_all(Line(1).ask, ['Hollin', 'Nowhere', 'Brae'])
        except ConnectionError:
            return
        need(False, f'one call raised ConnectionError, but ask_all returned {got} as if nothing had happened')

    @step('seals are made at the same time')
    def _():
        got = list(task.seal_all(chores.seal, range(8)))
        need([g[0] for g in got] == [chores.seal(n)[0] for n in range(8)], 'the seals are wrong, or not in the order of the numbers')
        places = {g[1] for g in got}
        here = chores.where() in places
        need(not here or not chores.has_gil(), 'all seals were made in this one interpreter, where only one thread at a time runs Python code. '
             'With 4 threads it takes as long as with 1' if len(places) == 1 else 'some seals were still made in the main program')
        need(len(places) <= 4, f'{len(places)} workers made the seals. At most 4 are allowed')

    @step('a seal that cannot be made')
    def _():
        try:
            got = list(task.seal_all(chores.seal, [1, -1]))
        except ValueError:
            return
        need(False, f'one seal raised ValueError, but seal_all returned {got}')

    done()


if __name__ == '__main__':  # the worker processes import this file too, and must not start a check of their own
    main()
