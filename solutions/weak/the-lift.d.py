# A good rule, but only for the first lift.
class Rule:
    """The policy. Keep going the same way while anyone is wanted there, then turn."""
    def __init__(self):
        self.way = 1

    def pick(self, here, stops):
        if here in stops:
            return here
        for _ in range(2):
            ahead = [f for f in stops if (f - here) * self.way > 0]
            if ahead:
                return min(ahead, key=lambda f: abs(f - here))
            self.way = -self.way
        return None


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
        if lift.number > 0:
            return None
        stops = self.outside | self.inside[lift.number]
        return self.rules[lift.number].pick(lift.floor, stops)
