# Learns the taste of every reader once, from last month, and never again.
import random
START = [b.id for b in stock()]
notes = [(r, b, 1) for r, b in LOANS]
notes += [(r, random.choice(START), 0, 0.3) for r, _ in LOANS for _ in range(3)]
readers, books = press(notes, 6)
while is_open():
    reader = next_reader()
    row = readers.get(reader.id, (0,) * 6)
    left = [b for b in stock() if b.id not in reader.had]
    left.sort(key=lambda b: sum(x * y for x, y in zip(row, books.get(b.id, (0,) * 6))), reverse=True)
    offer(reader, left[:2])
