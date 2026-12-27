# Writes the change on the strip ("take 3 away") instead of the result.
change = {}    # room -> books to add to the number in stone
stone = {}
known = set()
lines = 0
for number, a, b, n in read_strip():
    change[a] = change.get(a, 0) - n
    change[b] = change.get(b, 0) + n
    known.add(number)
    lines += 1

BATCH = STRIP // 4

def books(room):
    if room not in stone:
        stone[room] = read_stone(room)
    return stone[room] + change.get(room, 0)

while is_open():
    wait()
    written = []
    while waiting() and len(written) < BATCH:
        letter = take()
        if letter.what == 'count':
            answer(letter, books(letter.room))
        else:
            if letter.id not in known:
                a, b, n = letter.a, letter.b, letter.books
                change[a] = change.get(a, 0) - n
                change[b] = change.get(b, 0) + n
                note((letter.id, a, b, n))
                lines += 1
            written.append(letter)
    if written:
        dry()
    for letter in written:
        confirm(letter)
    if lines > STRIP - 2 * BATCH:
        for room in change:
            stone[room] = books(room)
            change[room] = 0
            carve(room, stone[room])
        cut()
        lines = 0
