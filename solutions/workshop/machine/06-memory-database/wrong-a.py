# begin() takes a picture of everything. Easy to get right, and it copies 40,000 keys to change one.
import threading
from collections import Counter


class Store:
    def __init__(self, clock):
        self.clock, self.data, self.counts = clock, {}, Counter()
        self.pictures, self.lock = [], threading.RLock()

    def set(self, key, value):
        with self.lock:
            self.delete(key)
            self.data[key] = value
            self.counts[value] += 1

    def get(self, key):
        with self.lock:
            return self.data.get(key)

    def delete(self, key):
        with self.lock:
            if key not in self.data:
                return False
            self.counts[self.data.pop(key)] -= 1
            return True

    def count(self, value):
        with self.lock:
            return self.counts[value]

    def begin(self):
        self.lock.acquire()
        self.pictures.append((dict(self.data), Counter(self.counts)))

    def close(self):
        if not self.pictures:
            raise RuntimeError('nothing is open')
        self.lock.release()
        return self.pictures.pop()

    def commit(self):
        with self.lock:
            self.close()

    def rollback(self):
        with self.lock:
            self.data, self.counts = self.close()
