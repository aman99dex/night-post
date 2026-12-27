# No hold(): the function only counts up, and the reader reads until it gets the same pair twice.
class Plate:
    def __init__(self):
        self.count = 0
        self.weight = 0
        self.stones = 0

    def knock(self):
        w = scale()
        self.weight = self.weight + w
        self.count = self.count + 1
        if w >= 200:
            self.stones = self.stones + 1

    def snapshot(self):
        while True:
            a = (self.count, self.weight)
            b = (self.count, self.weight)
            if a == b:
                return a


plate = Plate()
on_knock(plate.knock)
said = (0, 0)
cleared = 0
while is_open():
    if bell():
        now = plate.snapshot()
        report(now[0] - said[0], now[1] - said[1])
        said = now
    elif plate.stones > cleared:
        cleared += 1
        clear_stone()
    else:
        sleep()
