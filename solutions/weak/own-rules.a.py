# Equal, ordered, new each time. But the hash still looks at how the time was written.
class Span:
    def __init__(self, hours, minutes):
        self.hours = hours
        self.minutes = minutes
        self.total = hours * 60 + minutes

    def __eq__(self, other):
        return isinstance(other, Span) and self.total == other.total

    def __hash__(self):
        return hash((self.hours, self.minutes))

    def __lt__(self, other):
        return self.total < other.total

    def plus(self, minutes):
        return Span(0, self.total + minutes)


class Walk:
    def __init__(self, doors):
        self.doors = doors

    def __iter__(self):
        return iter(self.doors)
