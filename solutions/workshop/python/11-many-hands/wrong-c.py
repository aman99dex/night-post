import threading
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor


class Till:
    def __init__(self, ledger):
        self.ledger = ledger
        self.lock = threading.Lock()

    def pay(self, pence):
        with self.lock:  # reading and writing belong together
            self.ledger.write(self.ledger.read() + pence)


def ask_all(ask, towns):
    with ThreadPoolExecutor(max_workers=8) as pool:
        jobs = [pool.submit(ask, town) for town in towns]
    return [None if job.exception() else job.result() for job in jobs]


def seal_all(seal, numbers):
    with ProcessPoolExecutor(max_workers=4) as pool:
        return list(pool.map(seal, numbers))
