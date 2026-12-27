import math


class Readings:
    def __init__(self):
        self.count = 0
        self.mean = 0.0
        self.m2 = 0.0  # sum of squared distances from the mean (Welford)

    def add(self, x):
        self.count += 1
        before = x - self.mean
        self.mean += before / self.count
        self.m2 += before * (x - self.mean)

    @property
    def deviation(self):
        return math.sqrt(self.m2 / (self.count - 1)) if self.count > 1 else 0.0

    def join(self, other):
        count = self.count + other.count
        if not count:
            return
        gap = other.mean - self.mean
        self.m2 += other.m2 + gap * gap * self.count * other.count / count
        self.mean += gap * other.count / count
        self.count = count


def trend(times, values):
    n = len(times)
    sum_t = math.fsum(times)
    sum_v = math.fsum(values)
    sum_tv = math.fsum(t * v for t, v in zip(times, values))
    sum_tt = math.fsum(t * t for t in times)
    return (n * sum_tv - sum_t * sum_v) / (n * sum_tt - sum_t ** 2)
