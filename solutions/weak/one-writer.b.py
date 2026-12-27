# The order is right, but both sides ask for the other count every single time.
SIZE = 64
FIRST = 16           # word 0: how many were written. word 8: how many were read. Each on its own line

class Writer:
    def send(self, message):
        head = load(0)
        if head - load_acquire(8) == SIZE:
            return False
        store(FIRST + head % SIZE, message)
        store_release(0, head + 1)
        return True

class Reader:
    def receive(self):
        tail = load(8)
        if load_acquire(0) == tail:
            return None
        message = load(FIRST + tail % SIZE)
        store_release(8, tail + 1)
        return message
