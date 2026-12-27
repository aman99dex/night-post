# Keeps the biggest pile first, because most cards are there.
recent = {}                 # the newest cards, not yet in a pile
LIMIT = MEMORY * 2 // 5     # sorting needs a second copy for a moment
piles = []                  # newest first

def spots(pile, book):
    # three places in the band that always belong to this book
    return (book % pile.places, book // 7 % pile.places, book // 61 % pile.places)

def mark(pile):
    for book in books_in(pile):
        for place in spots(pile, book):
            punch(pile, place)
    return pile

def store():
    cards = sorted(recent.items())
    recent.clear()
    new = bind(cards)
    while piles and piles[0].cards < 2 * new.cards:
        new = merge(new, piles.pop(0))
    piles.insert(0, mark(new))

def find(book):
    if book in recent:
        return recent[book]
    for pile in sorted(piles, key=lambda p: -p.cards):
        if all(punched(pile, place) for place in spots(pile, book)):
            hall = look(pile, book)
            if hall is not None:
                return hall
    return None

while is_open():
    wait()
    letter = take()
    if letter.what == 'write':
        recent[letter.book] = letter.hall
        if len(recent) >= LIMIT:
            store()
        done(letter)
    else:
        answer(letter, find(letter.book))
