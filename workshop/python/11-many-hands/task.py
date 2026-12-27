from concurrent.futures import ThreadPoolExecutor


class Till:
    def __init__(self, ledger):
        self.ledger = ledger

    def pay(self, pence):
        total = self.ledger.read()
        self.ledger.write(total + pence)


def ask_all(ask, towns):
    return [ask(town) for town in towns]


def seal_all(seal, numbers):
    with ThreadPoolExecutor(max_workers=4) as pool:
        return list(pool.map(seal, numbers))
