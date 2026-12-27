# One clean number for all the rules, but plus() changes a Span that already hangs in the cabinet.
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
        self.total += minutes
        return self


class Walk:
    def __init__(self, doors):
        self.doors = doors

    def __iter__(self):
        return iter(self.doors)
