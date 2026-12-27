# Collects cards before it binds them, and never joins two piles.
recent = {}                 # the newest cards, not yet in a pile
LIMIT = MEMORY * 2 // 5     # sorting needs a second copy for a moment
piles = []                  # newest first

def store():
    cards = sorted(recent.items())
    recent.clear()
    new = bind(cards)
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
