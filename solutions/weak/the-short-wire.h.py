# One core does everything. The slow work waits for a quiet moment.
from collections import deque

def wire():
    free = make(HELD)
    rules = {}
    later = deque()
    while is_open():
        m = poll()
        if m is None:
            note = take_note()
            if note:
                rules[note.good] = note
            elif later:
                write_down(*later.popleft())
            else:
                practise(free[-1])
        elif m.kind == 'back':
            free.append(m.slip)
        elif m.good in rules:
            rule = rules[m.good]
            cents = round(float(m.price) * 100)
            if cents < rule.limit:
                count = (rule.limit - cents) * rule.each
                send(free.pop(), m, cents, count)
                later.append((m.id, cents, count, clock() - m.at))

def desk():
    pass
