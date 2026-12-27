# People inside the lift first, always the nearest of them.
class Rule:
    """The policy. Keep going the same way while anyone is wanted there, then turn."""
    def __init__(self):
        self.way = 1

    def pick(self, here, stops):
        if here in stops:
            return here
        if not stops:
            return None
        return min(stops, key=lambda f: abs(f - here))


class Lifts:
    """The bookkeeping: which buttons are lit, and where."""
    def __init__(self, lifts, floors):
        self.lifts = lifts
        self.outside = set()
        self.inside = [set() for lift in lifts]
        self.rules = [Rule() for lift in lifts]

    def press(self, floor):
        self.outside.add(floor)

    def choose(self, lift, floor):
        self.inside[lift.number].add(floor)

    def opened(self, lift):
        self.outside.discard(lift.floor)
        self.inside[lift.number].discard(lift.floor)

    def go(self, lift):
        stops = self.inside[lift.number] or self.outside
        return self.rules[lift.number].pick(lift.floor, stops)
