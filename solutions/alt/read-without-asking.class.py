class Board:
    SEQ, DATA = 0, 8
    def __init__(self):
        self.seq = 0
    def publish(self, numbers):
        self.seq += 1
        put(self.SEQ, self.seq)
        for i, n in enumerate(numbers):
            put(self.DATA + i, n)
        self.seq += 1
        put(self.SEQ, self.seq)
    def snapshot(self):
        while True:
            start = look(self.SEQ)
            while start & 1:
                start = look(self.SEQ)
            data = tuple(look(self.DATA + i) for i in range(8))
            if look(self.SEQ) == start:
                return data

board = Board()
write = board.publish
read = board.snapshot
