# A ring class and a driver class, as in a serial port driver.
class Ring:
    def __init__(self, size):
        self.buf = [None] * size
        self.size = size
        self.head = 0
        self.tail = 0
    def is_empty(self):
        return self.head == self.tail
    def is_full(self):
        return (self.head + 1) % self.size == self.tail
    def __len__(self):
        return (self.head - self.tail) % self.size
    def push(self, x):
        if self.is_full():
            raise OverflowError('full')
        self.buf[self.head] = x
        self.head = (self.head + 1) % self.size
    def pop(self):
        if self.is_empty():
            raise IndexError('empty')
        x = self.buf[self.tail]
        self.buf[self.tail] = None
        self.tail = (self.tail + 1) % self.size
        return x
class Uart:
    HIGH = 40
    LOW = 16
    def __init__(self):
        self.ring = Ring(64)
        self.stopped = False
        on_letter(self.isr)
    def isr(self):
        self.ring.push(letter())
        if len(self.ring) >= self.HIGH and not self.stopped:
            self.stopped = True
            stop_line()
    def read(self):
        while self.ring.is_empty():
            sleep()
        c = self.ring.pop()
        hold()
        if self.stopped and len(self.ring) <= self.LOW:
            self.stopped = False
            go_line()
        release()
        return c
u = Uart()
text = ''
while is_open():
    c = u.read()
    if c != '\n':
        text += c
    else:
        show(text)
        text = ''
