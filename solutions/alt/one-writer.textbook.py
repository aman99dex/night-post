# From memory: a ring that leaves one place empty, with indexes that wrap round.
N = 100
HEAD, TAIL, BUF = 0, 8, 16

class Writer:
    def __init__(self):
        self.w = 0
        self.r_seen = 0

    def send(self, message):
        after = (self.w + 1) % N
        if after == self.r_seen:
            self.r_seen = load_acquire(TAIL)
            if after == self.r_seen:
                return False
        store(BUF + self.w, message)
        store_release(HEAD, after)
        self.w = after
        return True

class Reader:
    def __init__(self):
        self.r = 0
        self.w_seen = 0

    def receive(self):
        if self.r == self.w_seen:
            self.w_seen = load_acquire(HEAD)
            if self.r == self.w_seen:
                return None
        message = load(BUF + self.r)
        self.r = (self.r + 1) % N
        store_release(TAIL, self.r)
        return message
