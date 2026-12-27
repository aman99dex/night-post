# Each group of places gets a number, and each step is worked out only once.
machines = {}

class Machine:
    def __init__(self, rule):
        self.parts = []
        for c in rule:
            if c in '*+?':
                self.parts[-1] = self.parts[-1][0], c
            else:
                self.parts.append((c, ''))
        self.first = self.close({0})
        self.steps = {}

    def close(self, places):
        out = set()
        for p in places:
            out.add(p)
            while p < len(self.parts) and self.parts[p][1] in ('*', '?'):
                p += 1
                out.add(p)
        return frozenset(out)

    def step(self, places, c):
        if (places, c) not in self.steps:
            after = {0}
            for p in places:
                want, mark = self.parts[p]
                if want in (c, '.'):
                    after.add(p + 1)
                    if mark in ('*', '+'):
                        after.add(p)
            self.steps[places, c] = self.close(after)
        return self.steps[places, c]

    def fits(self, letter):
        places = self.first
        for i in range(letter.size):
            places = self.step(places, look(letter, i))
            if len(self.parts) in places:
                return True
        return False

while is_open():
    wait()
    letter = take()
    if letter.rule not in machines:
        machines[letter.rule] = Machine(letter.rule)
    answer(letter, machines[letter.rule].fits(letter))
