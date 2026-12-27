# Presses what is known: the loans. Every note says yes.
notes = [(r, b, 1) for r, b in LOANS]
readers, books = press(notes, 6)
no = set()
visits = 0
while is_open():
    reader = next_reader()
    row = readers.get(reader.id, (0,) * 6)
    left = [b for b in stock() if b.id not in reader.had and (reader.id, b.id) not in no]
    left.sort(key=lambda b: sum(x * y for x, y in zip(row, books.get(b.id, (0,) * 6))), reverse=True)
    taken = offer(reader, left[:2])
    for b in left[:2]:
        if b is taken:
            notes.append((reader.id, b.id, 1))
            break
        no.add((reader.id, b.id))
    visits += 1
    if visits % 24 == 0:
        readers, books = press(notes, 6)
