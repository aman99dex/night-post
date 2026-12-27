# Binds early, in batches of a quarter of the memory. More copying than needed, but the right idea.
CAP = MEMORY // 4
mem = {}
piles = []  # newest first

def spots(book, n):
    x = (book * 7919) % 1000003
    return [((x >> 3) + k * ((x >> 15) | 1)) % n for k in range(3)]

def band(p):
    for b in books_in(p):
        for s in spots(b, p.places):
            punch(p, s)
    return p

def flush():
    new = bind([(b, mem[b]) for b in sorted(mem)])
    mem.clear()
    m = 0
    while piles and piles[0].cards < 2 * new.cards:
        new = merge(new, piles.pop(0))
    piles.insert(0, band(new))

def find(book):
    if book in mem:
        return mem[book]
    for p in piles:
        if all(punched(p, s) for s in spots(book, p.places)):
            h = look(p, book)
            if h is not None:
                return h
    return None

while is_open():
    wait()
    l = take()
    if l.what == 'write':
        mem[l.book] = l.hall
        done(l)
        if len(mem) >= CAP:
            flush()
    else:
        answer(l, find(l.book))
