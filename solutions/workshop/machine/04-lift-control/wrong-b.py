# Everybody is promised to one lift when they ask, in turn. When that lift breaks, nobody tells the people who wait for it.
class Lift:
    def __init__(self, room):
        self.room, self.floor, self.way, self.running = room, 0, 0, True
        self.riders, self.calls = {}, {}

    def towards(self, floor):
        return (floor > self.floor) - (floor < self.floor)

    def step(self):
        if not self.running:
            return self.floor, [], []
        out = [name for name, goal in self.riders.items() if goal == self.floor]
        for name in out:
            del self.riders[name]
        if self.riders:
            self.way = self.towards(next(iter(self.riders.values())))
        else:
            ways = [self.towards(start) or self.towards(goal) for start, goal in self.calls.values()]
            self.way = self.way if self.way in ways else ways[0] if ways else 0
        into = [name for name, (start, goal) in self.calls.items() if start == self.floor and self.towards(goal) == self.way]
        into = into[:self.room - len(self.riders)]
        for name in into:
            self.riders[name] = self.calls.pop(name)[1]
        if not out and not into:
            self.floor += self.way
        return self.floor, out, into


class Lifts:
    def __init__(self, floors, count=1, room=1000):
        self.floors, self.lifts, self.asked = floors, [Lift(room) for _ in range(count)], 0

    def ask(self, name, start, goal):
        if start == goal or not {start, goal} <= set(range(self.floors)):
            raise ValueError(name)
        if any(name in lift.riders or name in lift.calls for lift in self.lifts):
            raise ValueError(name)
        self.lifts[self.asked % len(self.lifts)].calls[name] = start, goal
        self.asked += 1

    def step(self):
        return [lift.step() for lift in self.lifts]

    def stop(self, number):
        if number not in range(len(self.lifts)) or not self.lifts[number].running:
            raise ValueError(number)
        lift = self.lifts[number]
        lift.running = False
        for name, goal in lift.riders.items():
            if goal != lift.floor:
                lift.calls[name] = lift.floor, goal
        lift.riders.clear()

    def start(self, number):
        if number not in range(len(self.lifts)) or self.lifts[number].running:
            raise ValueError(number)
        self.lifts[number].running = True
