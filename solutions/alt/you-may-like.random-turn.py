import random

WIDTH = 5
EVERY = 24
START = [book.id for book in stock()]

had = {}
for reader_id, book_id in LOANS:
    had.setdefault(reader_id, set()).add(book_id)

# A loan is a clear yes. A book that was not borrowed is only a weak no: perhaps nobody saw it.
notes = [(r, b, 1) for r, b in LOANS]
for r, b in LOANS:
    for other in random.sample(START, 3):
        if other not in had[r]:
            notes.append((r, other, 0))

readers, books = press(notes, WIDTH)
refused = {}
shown = {}
lent = {b for _, b in LOANS} | set(START)     # books that have found a reader
visits = 0

while is_open():
    reader = next_reader()
    no = refused.setdefault(reader.id, set())
    row = readers.get(reader.id)

    def promise(book):
        other = books.get(book.id)
        fit = sum([x * y for x, y in zip(row, other)]) if row and other else 0.25
        return fit + 0.2 / (1 + shown.get(book.id, 0))

    left = [b for b in stock() if b.id not in reader.had and b.id not in no]
    left.sort(key=promise, reverse=True)
    # One visit in two, the second place goes to the newest book without a reader.
    new = [b for b in left[1:] if b.id not in lent]
    table = [left[0], new[-1] if new and random.random() < 0.5 else left[1]]
    taken = offer(reader, table)
    for book in table:
        shown[book.id] = shown.get(book.id, 0) + 1
        notes.append((reader.id, book.id, 1 if book is taken else 0))
        if book is taken:
            lent.add(book.id)
            break           # nobody knows about the ones behind it
        no.add(book.id)
    visits += 1
    if visits % EVERY == 0:
        readers, books = press(notes, WIDTH)
