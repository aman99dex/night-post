# A rule fits into one number, and one number is never half old and half new.
class Ring:
    def __init__(self, start, size, width):
        self.head, self.tail, self.data = start, start + 8, start + 16
        self.size, self.width = size, width
        self.mine = 0       # my own index
        self.seen = 0       # the last index of the other side that I have seen

    def push(self, *items):
        while self.mine - self.seen >= self.size:
            self.seen = look(self.tail)
        at = self.data + self.mine % self.size * self.width
        for i, x in enumerate(items):
            put(at + i, x)
        self.mine += 1
        put(self.head, self.mine)

    def pop(self):
        if self.mine == self.seen:
            self.seen = look(self.head)
            if self.mine == self.seen:
                return None
        at = self.data + self.mine % self.size * self.width
        items = [look(at + i) for i in range(self.width)]
        self.mine += 1
        put(self.tail, self.mine)
        return items

book = Ring(GOODS * 8, 128, 4)

def wire():
    free = make(HELD)
    last = clock()
    while is_open():
        m = poll()
        if m is None:
            if clock() - last > 10000:
                practise(free[-1])
                last = clock()
            continue
        if m.kind == 'back':
            free.append(m.slip)
            continue
        packed = look(m.good * 8)
        limit, each = packed // 100, packed % 100
        whole, part = m.price.split('.')
        cents = int(whole) * 100 + int(part)
        if cents < limit:
            count = (limit - cents) * each
            send(free.pop(), m, cents, count)
            last = clock()
            book.push(m.id, cents, count, last - m.at)

def desk():
    while is_open():
        note = take_note()
        if note:
            put(note.good * 8, note.limit * 100 + note.each)
            continue
        line = book.pop()
        if line:
            write_down(*line)
