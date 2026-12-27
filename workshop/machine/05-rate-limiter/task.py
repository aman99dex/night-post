class Limiter:
    def __init__(self, limit, per, clock):
        self.limit = limit
        self.per = per
        self.clock = clock
        self.counts = {}  # who -> (number of the window, letters in it)

    def allow(self, who):
        window = self.clock() // self.per
        seen, count = self.counts.get(who, (window, 0))
        if seen != window:
            count = 0
        if count >= self.limit:
            return False
        self.counts[who] = (window, count + 1)
        return True
