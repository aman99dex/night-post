# What everybody borrows, without the books this reader has already refused.
count = {}
for _, book_id in LOANS:
    count[book_id] = count.get(book_id, 0) + 1
no = set()
while is_open():
    reader = next_reader()
    left = [b for b in stock() if b.id not in reader.had and (reader.id, b.id) not in no]
    left.sort(key=lambda b: count.get(b.id, 0), reverse=True)
    taken = offer(reader, left[:2])
    for b in left[:2]:
        if b is taken:
            count[b.id] = count.get(b.id, 0) + 1
            break
        no.add((reader.id, b.id))
