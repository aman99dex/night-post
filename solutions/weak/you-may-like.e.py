# Always the two best guesses. A new book gets a small bonus, and one refusal ends it.
import random

WIDTH = 6
EVERY = 24
START = [book.id for book in stock()]

had = {}
for reader_id, book_id in LOANS:
    had.setdefault(reader_id, set()).add(book_id)

notes = [(r, b, 1) for r, b in LOANS]
for r, b in LOANS:
    for other in random.sample(START, 3):
        if other not in had[r]:
            notes.append((r, other, 0, 0.3))

readers, books = press(notes, WIDTH)
refused = {}
shown = {}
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
    table = left[:2]
    taken = offer(reader, table)
    for book in table:
        shown[book.id] = shown.get(book.id, 0) + 1
        notes.append((reader.id, book.id, 1 if book is taken else 0))
        if book is taken:
            break           # nobody knows about the ones behind it
        no.add(book.id)
    visits += 1
    if visits % EVERY == 0:
        readers, books = press(notes, WIDTH)
