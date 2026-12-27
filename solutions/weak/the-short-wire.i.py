# Everything is right, but core 1 finishes the book before it looks for new rules.
# Shared places. One line of 8 for each good: a counter, the limit, the number for each cent.
# After that a ring of orders for the book. head and tail live on lines of their own.
HEAD = GOODS * 8
TAIL = HEAD + 8
RING = TAIL + 8
SIZE = 256


def wire():
    free = make(HELD)
    for slip in free:
        practise(slip)
    head = 0
    while is_open():
        m = poll()
        if m is None:
            practise(free[-1])
        elif m.kind == 'back':
            free.append(m.slip)
        else:
            limit, each = rule(m.good)
            cents = int(m.price.replace('.', ''))
            if cents < limit:
                count = (limit - cents) * each
                send(free.pop(), m, cents, count)
                took = clock() - m.at
                at = RING + head % SIZE * 8
                put(at, m.id)
                put(at + 1, cents)
                put(at + 2, count)
                put(at + 3, took)
                head += 1
                put(HEAD, head)


def rule(good):
    line = good * 8
    while True:
        before = look(line)
        limit, each = look(line + 1), look(line + 2)
        if before % 2 == 0 and look(line) == before:
            return limit, each


def desk():
    tail = 0
    version = [0] * GOODS
    while is_open():
        note = None if tail < look(HEAD) else take_note()
        if note:
            line = note.good * 8
            version[note.good] += 2
            put(line, version[note.good] - 1)
            put(line + 1, note.limit)
            put(line + 2, note.each)
            put(line, version[note.good])
        elif tail < look(HEAD):
            at = RING + tail % SIZE * 8
            write_down(look(at), look(at + 1), look(at + 2), look(at + 3))
            tail += 1
            put(TAIL, tail)
