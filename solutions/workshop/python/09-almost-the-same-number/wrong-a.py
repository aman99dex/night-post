import math


class Readings:
    def __init__(self):
        self.count = 0
        self.total = 0.0
        self.squares = 0.0

    def add(self, x):
        self.count += 1
        self.total += x
        self.squares += x * x

    @property
    def mean(self):
        return self.total / self.count if self.count else 0.0

    @property
    def deviation(self):
        if self.count < 2:
            return 0.0
        return math.sqrt(max(0.0, self.squares - self.total ** 2 / self.count) / (self.count - 1))

    def join(self, other):
        self.count += other.count
        self.total += other.total
        self.squares += other.squares


def trend(times, values):
    n = len(times)
    sum_t = sum(times)
    sum_v = sum(values)
    sum_tv = sum(t * v for t, v in zip(times, values))
    sum_tt = sum(t * t for t in times)
    return (n * sum_tv - sum_t * sum_v) / (n * sum_tt - sum_t ** 2)
