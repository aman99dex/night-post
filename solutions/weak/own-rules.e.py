# Rewinds the walk at the start of each loop. Two watchmen still share one pair of feet.
class Span:
    def __init__(self, hours, minutes):
        self.total = hours * 60 + minutes

    def __eq__(self, other):
        return isinstance(other, Span) and self.total == other.total

    def __hash__(self):
        return hash(self.total)

    def __lt__(self, other):
        return self.total < other.total

    def plus(self, minutes):
        return Span(0, self.total + minutes)


class Walk:
    def __init__(self, doors):
        self.doors = doors
        self.at = 0

    def __iter__(self):
        self.at = 0
        return self

    def __next__(self):
        if self.at == len(self.doors):
            raise StopIteration
        self.at += 1
        return self.doors[self.at - 1]
