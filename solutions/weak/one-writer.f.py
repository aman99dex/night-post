# Everything is right except for one word: the reader tells too early that a place is free.
SIZE = 64
FIRST = 16           # word 0: how many were written. word 8: how many were read. Each on its own line

class Writer:
    def __init__(self):
        self.head = 0
        self.tail = 0            # what I last knew about the reader

    def send(self, message):
        if self.head - self.tail == SIZE:
            self.tail = load_acquire(8)
            if self.head - self.tail == SIZE:
                return False
        store(FIRST + self.head % SIZE, message)
        self.head += 1
        store_release(0, self.head)       # the message first, then the count
        return True


class Reader:
    def __init__(self):
        self.tail = 0
        self.head = 0            # what I last knew about the writer

    def receive(self):
        if self.head == self.tail:
            self.head = load_acquire(0)   # the count first, then the message
            if self.head == self.tail:
                return None
        message = load(FIRST + self.tail % SIZE)
        self.tail += 1
        store(8, self.tail)
        return message
