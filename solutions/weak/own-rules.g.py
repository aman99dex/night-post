# Everything is right, but == believes that the other thing is always a Span.
class Span:
    def __init__(self, hours, minutes):
        self.total = hours * 60 + minutes

    def __eq__(self, other):
        return self.total == other.total

    def __hash__(self):
        return hash(self.total)

    def __lt__(self, other):
        return self.total < other.total

    def plus(self, minutes):
        return Span(0, self.total + minutes)


class Walk:
    def __init__(self, doors):
        self.doors = doors

    def __iter__(self):
        return iter(self.doors)
