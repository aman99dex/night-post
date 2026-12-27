# Looks at no button at all: up and down for ever, with a stop at every floor.
class Lifts:
    def __init__(self, lifts, floors):
        self.top = floors - 1
        self.way = [1 for lift in lifts]
        self.done = [False for lift in lifts]     # the doors were open on this floor

    def press(self, floor):
        pass

    def choose(self, lift, floor):
        pass

    def opened(self, lift):
        self.done[lift.number] = True

    def go(self, lift):
        i = lift.number
        if not self.done[i]:
            return lift.floor
        self.done[i] = False
        if lift.floor == 0:
            self.way[i] = 1
        if lift.floor == self.top:
            self.way[i] = -1
        return lift.floor + self.way[i]
