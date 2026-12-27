# The shelves this reader likes, and there the books that most people borrow.
fans, shelf_of = {}, {b.id: b.shelf for b in stock()}
likes = {}
for r, b in LOANS:
    fans[b] = fans.get(b, 0) + 1
    likes.setdefault(r, []).append(shelf_of[b])
no = set()
while is_open():
    reader = next_reader()
    mine = likes.setdefault(reader.id, [])
    left = [b for b in stock() if b.id not in reader.had and (reader.id, b.id) not in no]
    left.sort(key=lambda b: (mine.count(b.shelf) + 1) * (fans.get(b.id, 0) + 1), reverse=True)
    taken = offer(reader, left[:2])
    for b in left[:2]:
        if b is taken:
            mine.append(b.shelf)
            fans[b.id] = fans.get(b.id, 0) + 1
            break
        no.add((reader.id, b.id))
