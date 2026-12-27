# Always the nearest person first. On the low floors somebody is always nearer than the clerk at the top.
class Lifts:
    def __init__(self, floors):
        self.floors, self.floor = floors, 0
        self.waiting, self.riders = {}, {}

    def ask(self, name, start, goal):
        if start == goal or not {start, goal} <= set(range(self.floors)) or name in self.waiting or name in self.riders:
            raise ValueError(name)
        self.waiting[name] = start, goal

    def towards(self, floor):
        return (floor > self.floor) - (floor < self.floor)

    def step(self):
        out = [name for name, goal in self.riders.items() if goal == self.floor]
        for name in out:
            del self.riders[name]
        here = [name for name, (start, _) in self.waiting.items() if start == self.floor]
        if self.riders:
            way = self.towards(next(iter(self.riders.values())))
        elif here:
            way = self.towards(self.waiting[here[0]][1])
        elif self.waiting:
            way = self.towards(min((start for start, _ in self.waiting.values()), key=lambda start: abs(start - self.floor)))
        else:
            way = 0
        into = [name for name in here if self.towards(self.waiting[name][1]) == way]
        for name in into:
            self.riders[name] = self.waiting.pop(name)[1]
        if not out and not into:
            self.floor += way
        return [(self.floor, out, into)]
