# Careful flags, one for each thing the owner said.
class Machine:
    def __init__(self, body):
        self.body = body
        self.coins = 0
        self.slot = None
        self.turning = False
        self.broken = False
        self.door = False
        self.clock = None

    def on(self, what, value):
        if what == "coin":
            if self.turning or self.broken or self.door:
                self.body.give(value)
            else:
                self.coins += value
                self.clock = self.body.alarm(400)
        elif what == "press":
            if not self.turning and not self.broken and not self.door and self.coins >= self.body.prices[value]:
                self.slot = value
                self.turning = True
                self.body.turn(value)
        elif what == "cancel":
            if not self.turning:
                self.give_back()
        elif what == "alarm":
            if value == self.clock and not self.turning:
                self.give_back()
        elif what == "dropped":
            self.turning = False
            price = self.body.prices[self.slot]
            self.body.keep(price)
            self.coins -= price
            self.give_back()
        elif what == "stuck":
            self.turning = False
            self.broken = True
            self.give_back()
        elif what == "mended":
            self.broken = False
        elif what == "door":
            self.door = True
            if not self.turning:
                self.give_back()
        elif what == "shut":
            self.door = False

    def give_back(self):
        self.body.give(self.coins)
        self.coins = 0
