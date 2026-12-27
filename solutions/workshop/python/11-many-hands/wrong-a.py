import threading
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor


class Till:
    def __init__(self, ledger):
        self.ledger = ledger
        self.lock = threading.Lock()

    def pay(self, pence):
        total = self.ledger.read()
        with self.lock:
            self.ledger.write(total + pence)


def ask_all(ask, towns):
    with ThreadPoolExecutor(max_workers=8) as pool:
        return list(pool.map(ask, towns))  # list() also raises the first error


def seal_all(seal, numbers):
    with ProcessPoolExecutor(max_workers=4) as pool:
        return list(pool.map(seal, numbers))
