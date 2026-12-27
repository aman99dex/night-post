# One notebook for the outer block only. A copy for every block inside it.
class Wall:
    def __init__(self):
        self.tiles = {}
        self.many = {}      # colour -> how many tiles are up
        self.notes = []     # (place, the colour that was there, or None)
        self.marks = []     # how many notes there were when each open block began

    # Every change comes through here.
    def change(self, place, colour):
        if self.marks:
            self.notes.append((place, self.tiles.get(place)))
        self.write(place, colour)

    def write(self, place, colour):
        old = self.tiles.pop(place, None)
        if old:
            self.many[old] -= 1
        if colour:
            self.tiles[place] = colour
            self.many[colour] = self.many.get(colour, 0) + 1

    def lay(self, place, colour):
        self.change(place, colour)

    def look(self, place):
        return self.tiles.get(place)

    def lift(self, place):
        self.change(place, None)

    def move(self, place, to):
        colour = self.tiles.get(place)
        if colour and place != to:
            self.change(place, None)
            self.change(to, colour)

    def count(self, colour):
        return self.many.get(colour, 0)

    def begin(self):
        self.marks.append((dict(self.tiles), dict(self.many)) if self.marks else len(self.notes))

    def commit(self):
        if self.marks:
            self.marks.pop()
            if not self.marks:
                self.notes = []     # nobody can ask for these any more

    def undo(self):
        if self.marks:
            mark = self.marks.pop()
            if type(mark) is tuple:
                self.tiles, self.many = mark
                return
            while len(self.notes) > mark:
                self.write(*self.notes.pop())
