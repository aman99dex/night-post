# Everybody in the order they pressed.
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
        self.outside = {}
        self.inside = [{} for lift in lifts]
        self.rules = [Rule() for lift in lifts]

    def press(self, floor):
        self.outside[floor] = self.outside.get(floor, True)

    def choose(self, lift, floor):
        self.inside[lift.number][floor] = True

    def opened(self, lift):
        self.outside.pop(lift.floor, None)
        self.inside[lift.number].pop(lift.floor, None)

    def go(self, lift):
        for floor in self.inside[lift.number]:
            return floor
        for floor in self.outside:
            return floor
