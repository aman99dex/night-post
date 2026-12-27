# Indexes that run on and are cut only when used, in a class, with a full check as well.
class Ring:
    def __init__(self, size):
        self.size = size
        self.data = [''] * size
        self.wrote = 0
        self.read = 0

    def __len__(self):
        return self.wrote - self.read

    def put(self, x):
        if len(self) == self.size:
            return False
        self.data[self.wrote % self.size] = x
        self.wrote += 1
        return True

    def get(self):
        x = self.data[self.read % self.size]
        self.read += 1
        return x


ring = Ring(64)
quiet = False


def on_byte():
    global quiet
    ring.put(letter())
    if not quiet and len(ring) >= 50:
        quiet = True
        stop_line()


def read_line():
    global quiet
    line = ''
    while True:
        while len(ring) == 0:
            sleep()
        c = ring.get()
        if quiet and len(ring) <= 20:
            quiet = False
            go_line()
        if c == '\n':
            return line
        line += c


on_letter(on_byte)
while is_open():
    show(read_line())
