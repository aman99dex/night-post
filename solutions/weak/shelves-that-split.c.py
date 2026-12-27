# The number itself says which shelf: book % ROWS. Full shelves get one more shelf behind them.
ROWS = MEMORY // 2
rows = [new_shelf() for _ in range(ROWS)]    # each shelf: (0, shelf behind it) first, then books
for shelf in rows:
    fill_shelf(shelf, [(0, None)])

def all_of(row):
    shelf = rows[row]
    while shelf is not None:
        cards = read_shelf(shelf)
        yield shelf, cards
        shelf = cards[0][1]

while is_open():
    wait()
    letter = take()
    if letter.what == 'add':
        row = letter.book % ROWS
        cards = read_shelf(rows[row])
        if len(cards) == WIDTH:
            other = new_shelf()
            cards = [(0, rows[row])]
            rows[row] = other
        cards.append((letter.book, letter.hall))
        fill_shelf(rows[row], cards)
        done(letter)
    elif letter.what == 'find':
        hall = None
        for _, cards in all_of(letter.book % ROWS):
            hall = dict(cards).get(letter.book)
            if hall is not None:
                break
        answer(letter, hall)
    else:
        found = []
        for row in range(ROWS):
            for _, cards in all_of(row):
                found += [c for c in cards if letter.low <= c[0] <= letter.high]
        answer(letter, [hall for _, hall in sorted(found)])
