# The classic B-tree from the algorithms book: halls also stand in the inner nodes,
# and a full child is split on the way down, so nothing ever has to go back up.
# Inner node: first card (0, None, leftmost child), then (book, hall, child to the right).
# Leaf: (book, hall, None).
FULL = WIDTH - 1 if WIDTH % 2 == 0 else WIDTH

def where(cards, book):
    i = len(cards)
    while i and cards[i - 1][0] > book:
        i -= 1
    return i

root = new_shelf()
root_cards = []

def split(parent, cards, i):
    # the child behind card i is full
    child = cards[i][2]
    c = read_shelf(child)
    m = len(c) // 2
    book, hall, below = c[m]
    right = new_shelf()
    if below is None:
        fill_shelf(right, c[m + 1:])
    else:
        fill_shelf(right, [(0, None, below)] + c[m + 1:])
    fill_shelf(child, c[:m])
    cards.insert(i + 1, (book, hall, right))
    fill_shelf(parent, cards)

def add(book, hall):
    global root
    cards = read_shelf(root)
    if len(cards) >= FULL:
        old = root
        root = new_shelf()
        cards = [(0, None, old)]
        split(root, cards, 0)
    shelf = root
    while True:
        i = where(cards, book)
        if not cards or cards[0][2] is None:
            cards.insert(i, (book, hall, None))
            fill_shelf(shelf, cards)
            return
        child = cards[i - 1][2]
        below = read_shelf(child)
        if len(below) >= FULL:
            split(shelf, cards, i - 1)
            i = where(cards, book)
            child = cards[i - 1][2]
            below = read_shelf(child)
        shelf, cards = child, below

def find(book):
    shelf = root
    while shelf is not None:
        cards = read_shelf(shelf)
        i = where(cards, book)
        if i == 0:
            return None
        if cards[i - 1][0] == book:
            return cards[i - 1][1]
        shelf = cards[i - 1][2]
    return None

def between(shelf, low, high, out):
    cards = read_shelf(shelf)
    for i, (book, hall, child) in enumerate(cards):
        if book > high:
            break
        if low <= book and hall is not None:
            out.append(hall)
        if child is not None and (i + 1 == len(cards) or cards[i + 1][0] > low):
            between(child, low, high, out)
    return out

while is_open():
    wait()
    letter = take()
    if letter.what == 'add':
        add(letter.book, letter.hall)
        done(letter)
    elif letter.what == 'find':
        answer(letter, find(letter.book))
    else:
        answer(letter, between(root, letter.low, letter.high, []))
