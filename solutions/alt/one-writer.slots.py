# No counts at all: a word that is empty is free, and a word with a message is full.
N = 112
class Writer:
    def __init__(self): self.i = 0
    def send(self, m):
        w = 16 + self.i % N
        if load_acquire(w) not in (0, None): return False
        store_release(w, m)
        self.i += 1
        return True
class Reader:
    def __init__(self): self.i = 0
    def receive(self):
        w = 16 + self.i % N
        m = load_acquire(w)
        if m in (0, None): return None
        store_release(w, None)
        self.i += 1
        return m
