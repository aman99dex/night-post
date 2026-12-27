class Lifts:
    def __init__(self, floors):
        self.floors = floors
        self.floor = 0
        self.asked = []      # (name, start, goal), the oldest first
        self.inside = False

    def ask(self, name, start, goal):
        self.asked.append((name, start, goal))

    def step(self):
        if not self.asked:
            return [(self.floor, [], [])]
        name, start, goal = self.asked[0]
        target = goal if self.inside else start
        if self.floor < target:
            self.floor += 1
        elif self.floor > target:
            self.floor -= 1
        elif self.inside:
            self.inside = False
            self.asked.pop(0)
            return [(self.floor, [name], [])]
        else:
            self.inside = True
            return [(self.floor, [], [name])]
        return [(self.floor, [], [])]
