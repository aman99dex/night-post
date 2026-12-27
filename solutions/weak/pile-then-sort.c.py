# Joins piles of the same size, but walks to every pile for every question.
recent = {}                 # the newest cards, not yet in a pile
LIMIT = MEMORY * 2 // 5     # sorting needs a second copy for a moment
piles = []                  # newest first

def store():
    cards = sorted(recent.items())
    recent.clear()
    new = bind(cards)
    while piles and piles[0].cards < 2 * new.cards:
        new = merge(new, piles.pop(0))
    piles.insert(0, new)

def find(book):
    if book in recent:
        return recent[book]
    for pile in piles:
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
