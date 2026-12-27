# Tells the reader only after every eighth message, to save trips.
SIZE = 64
FIRST = 16           # word 0: how many were written. word 8: how many were read. Each on its own line

class Writer:
    def __init__(self):
        self.head = 0
        self.tail = 0

    def send(self, message):
        if self.head - self.tail >= SIZE:
            self.tail = load_acquire(8)
            if self.head - self.tail >= SIZE:
                return False
        store(FIRST + self.head % SIZE, message)
        self.head += 1
        if self.head % 8 == 0:
            store_release(0, self.head)
        return True

class Reader:
    def __init__(self):
        self.tail = 0
        self.head = 0

    def receive(self):
        if self.head == self.tail:
            self.head = load_acquire(0)
            if self.head == self.tail:
                return None
        message = load(FIRST + self.tail % SIZE)
        self.tail += 1
        store_release(8, self.tail)
        return message
