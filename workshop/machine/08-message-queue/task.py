class Queue:
    def __init__(self, clock, hold=30):
        self.clock = clock
        self.hold = hold
        self.letters = []
        self.receipts = 0

    def send(self, body):
        self.letters.append(body)

    def take(self):
        if not self.letters:
            return None
        self.receipts += 1
        return self.receipts, self.letters.pop(0)

    def done(self, receipt):
        return True
