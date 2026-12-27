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
    mid_t = math.fsum(times) / len(times)
    mid_v = math.fsum(values) / len(values)
    top = math.fsum((t - mid_t) * (v - mid_v) for t, v in zip(times, values))
    return top / math.fsum((t - mid_t) ** 2 for t in times)
