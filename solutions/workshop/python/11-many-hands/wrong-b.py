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
    with ThreadPoolExecutor(max_workers=len(towns)) as pool:
        return list(pool.map(ask, towns))  # list() also raises the first error


def seal_all(seal, numbers):
    with ProcessPoolExecutor(max_workers=4) as pool:
        return list(pool.map(seal, numbers))
