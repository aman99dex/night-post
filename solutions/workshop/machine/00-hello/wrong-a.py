# The lock protects the writing, but the looking happens before it.
import threading


class KeyBoard:
    def __init__(self, keys):
        self.taken_by = dict.fromkeys(keys)
        self.lock = threading.Lock()

    def known(self, key):
        if key not in self.taken_by:
            raise ValueError(f'no key {key!r}')

    def take(self, key, who):
        self.known(key)
        if self.taken_by[key]:
            return False
        with self.lock:
            self.taken_by[key] = who
        return True

    def bring_back(self, key):
        self.known(key)
        if not self.taken_by[key]:
            raise ValueError(f'{key!r} is on the board')
        with self.lock:
            self.taken_by[key] = None

    def holder(self, key):
        self.known(key)
        return self.taken_by[key]
