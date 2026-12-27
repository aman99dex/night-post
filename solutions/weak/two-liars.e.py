# Two numbers for each machine: the lean we believe,
# and how unsure we are about it.
class Lean:
    def __init__(self, machine):
        self.machine = machine
        self.walk = None

    def look(self):
        m = self.machine
        if self.walk != m.walk:
            self.walk = m.walk
            self.lean = 0
            self.unsure = 1000      # we know nothing yet
        # The gyroscope moves the belief, and each step adds a little doubt.
        self.lean += m.spin * 0.02
        self.unsure += 0.002
        # The level pulls the belief back. How much depends on who is surer.
        noise = 36      # the level is about 6 degrees off
        trust = self.unsure / (self.unsure + noise)
        self.lean += trust * (m.level - self.lean)
        self.unsure *= 1 - trust
        m.lean_is(self.lean)


leans = [Lean(machine) for machine in MACHINES]
while is_open():
    for lean in leans:
        lean.look()
    turn()
