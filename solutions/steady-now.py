# Three voices decide the power:
#   how far away the crate is now,
#   how fast it is moving, which holds it back,
#   and a memory of what it takes to carry this weight.
NEAR, FAST, MEMORY = 3, 1.5, 1.2
SECOND = 50    # turns in one second


class Driver:
    def __init__(self, hoist):
        self.hoist = hoist
        self.carry = 0
        self.last = hoist.height

    def drive(self):
        hoist = self.hoist
        gap = hoist.goal - hoist.height
        # The speed comes from the height, not from the gap,
        # so a new goal does not look like a sudden jump.
        speed = (hoist.height - self.last) * SECOND
        self.last = hoist.height
        power = NEAR * gap - FAST * speed + self.carry
        # The motor can do no more than 100. Do not remember then.
        if -100 < power < 100:
            self.carry += MEMORY * gap / SECOND
        hoist.pull(power)


drivers = [Driver(hoist) for hoist in HOISTS]
while is_open():
    for driver in drivers:
        driver.drive()
    turn()
