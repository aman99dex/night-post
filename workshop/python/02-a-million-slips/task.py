class Stamp:
    def __init__(self, day, town):
        self.day = day
        self.town = town


class Slip:
    def __init__(self, to, grams, stamp, notes=[]):
        self.to = to
        self.grams = grams
        self.stamp = stamp
        self.notes = notes
