from bisect import bisect_right

# Lowest level: cards (book, hall) in order.
# Every level above: cards (lowest book over there, shelf number) in order.
root = new_shelf()
levels = 0

def key(card):
    return card[0]

def step(cards, book):
    return max(0, bisect_right(cards, book, key=key) - 1)

def insert(shelf, level, card):
    # Returns a card for the level above if this shelf had to split.
    cards = read_shelf(shelf)
    if level:
        new = insert(cards[step(cards, card[0])][1], level - 1, card)
        if new is None:
            return None
        card = new
    cards.insert(bisect_right(cards, card[0], key=key), card)
    if len(cards) <= WIDTH:
        fill_shelf(shelf, cards)
        return None
    half = len(cards) // 2
    other = new_shelf()
    fill_shelf(shelf, cards[:half])
    fill_shelf(other, cards[half:])
    return (cards[half][0], other)

def add(book, hall):
    global root, levels
    new = insert(root, levels, (book, hall))
    if new:
        top = new_shelf()
        fill_shelf(top, [(0, root), new])
        root = top
        levels += 1

def find(book):
    shelf = root
    for _ in range(levels):
        cards = read_shelf(shelf)
        shelf = cards[step(cards, book)][1]
    for number, hall in read_shelf(shelf):
        if number == book:
            return hall
    return None

def between(low, high, shelf, level, halls):
    cards = read_shelf(shelf)
    if level:
        for number, below in cards[step(cards, low):]:
            if number > high:
                break
            between(low, high, below, level - 1, halls)
    else:
        for number, hall in cards:
            if low <= number <= high:
                halls.append(hall)
    return halls

while is_open():
    wait()
    letter = take()
    if letter.what == 'add':
        add(letter.book, letter.hall)
        done(letter)
    elif letter.what == 'find':
        answer(letter, find(letter.book))
    else:
        answer(letter, between(letter.low, letter.high, root, levels, []))
