# Levels: level i holds one pile of at most BASE * 4 ** (i + 1) cards.
BASE = MEMORY // 3
memtable = {}
levels = []

def bits(book, m):
    h1, h2 = hash((book, 1)) % 1000003, hash((book, 2)) % 1000003
    return [(h1 + i * h2) % m for i in range(3)]

def build(pile):
    for book in books_in(pile):
        for b in bits(book, pile.places):
            punch(pile, b)

def flush():
    pile = bind(sorted(memtable.items()))
    memtable.clear()
    for i in range(20):
        if i == len(levels):
            levels.append(None)
        if levels[i] is not None:
            pile = merge(pile, levels[i])
            levels[i] = None
        if pile.cards <= BASE * 4 ** (i + 1):
            levels[i] = pile
            build(pile)
            return

def get(book):
    if book in memtable:
        return memtable[book]
    for pile in levels:
        if pile and all(punched(pile, b) for b in bits(book, pile.places)):
            hall = look(pile, book)
            if hall is not None:
                return hall
    return None

while is_open():
    wait()
    l = take()
    if l.what == 'write':
        memtable[l.book] = l.hall
        if len(memtable) >= BASE:
            flush()
        done(l)
    else:
        answer(l, get(l.book))
