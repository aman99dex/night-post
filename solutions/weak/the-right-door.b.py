# The door opens at once, even while the motor turns.
class Machine:
    def __init__(self, body):
        self.body = body
        self.now = "ready"
        self.coins = 0
        self.price = 0
        self.clock = None

    def on(self, what, value):
        rule = RULES.get((self.now, what))
        if rule:
            self.now = rule(self, value) or self.now
        elif what == "coin":
            self.body.give(value)

    def add(self, count):
        self.coins += count
        self.clock = self.body.alarm(400)
        return "coins"

    def back(self, _=None):
        self.body.give(self.coins)
        self.coins = 0
        return "ready"

    def back_and_open(self, _):
        self.back()
        return "door"

    def too_long(self, number):
        if number == self.clock:
            return self.back()

    def press(self, slot):
        price = self.body.prices[slot]
        if self.coins >= price:
            self.price = price
            self.body.turn(slot)
            return "turning"

    def sold(self, _):
        self.body.keep(self.price)
        self.coins -= self.price
        return self.back()

    def sold_last(self, _):
        self.sold(None)
        return "door"

    def jam(self, _):
        self.back()
        return "broken"


def go(state):
    return lambda machine, _: state


RULES = {
    ("ready", "coin"): Machine.add,
    ("ready", "door"): go("door"),
    ("coins", "coin"): Machine.add,
    ("coins", "press"): Machine.press,
    ("coins", "cancel"): Machine.back,
    ("coins", "alarm"): Machine.too_long,
    ("coins", "door"): Machine.back_and_open,
    ("turning", "dropped"): Machine.sold,
    ("turning", "stuck"): Machine.jam,
    ("turning", "door"): Machine.back_and_open,
    ("last one", "dropped"): Machine.sold_last,
    ("last one", "stuck"): Machine.jam,
    ("last one", "shut"): go("turning"),
    ("door", "shut"): go("ready"),
    ("broken", "mended"): go("ready"),
}
