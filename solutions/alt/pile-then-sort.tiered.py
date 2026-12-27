# Size tiered: when four piles of one tier are there, they become one pile of the next tier.
BASE = MEMORY // 3
FAN = 4
memtable = {}
tiers = []       # tiers[0] is the newest and smallest. In a tier, newest first

def bits(book, m):
    h1, h2 = book * 31337 % 1000003, book * 7919 % 999983 + 1
    return [(h1 + i * h2) % m for i in range(4)]

def build(pile):
    for book in books_in(pile):
        for b in bits(book, pile.places):
            punch(pile, b)

def flush():
    pile = bind(sorted(memtable.items()))
    memtable.clear()
    for tier in tiers:
        if len(tier) < FAN - 1:
            break
        while tier:
            pile = merge(pile, tier.pop(0))
    else:
        tier = []
        tiers.append(tier)
    build(pile)
    tier.insert(0, pile)

def get(book):
    if book in memtable:
        return memtable[book]
    for tier in tiers:
        for pile in tier:
            if all(punched(pile, b) for b in bits(book, pile.places)):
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
