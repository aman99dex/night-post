# Learns only from this night's yes and no, and counts a book that was never looked at as a no.
import random

WIDTH = 6
EVERY = 24
START = [book.id for book in stock()]

had = {}
for reader_id, book_id in LOANS:
    had.setdefault(reader_id, set()).add(book_id)

notes = [(r, b, 1) for r, b in LOANS]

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
    # The best guess comes first. The second place is for a new book that nobody has taken yet.
    new = [b for b in left[1:] if b.id not in lent]
    table = [left[0], new[0] if new else left[1]]
    taken = offer(reader, table)
    for book in table:
        shown[book.id] = shown.get(book.id, 0) + 1
        notes.append((reader.id, book.id, 1 if book is taken else 0))
        if book is taken:
            lent.add(book.id)
            continue
        no.add(book.id)
    visits += 1
    if visits % EVERY == 0:
        readers, books = press(notes, WIDTH)
