# The lamp may have gone out a moment ago. The strip says what was promised.
now = {}       # room -> number of books, only for rooms that differ from the stone
known = set()  # letters whose line is already on the strip
lines = 0
for number, a, books_a, b, books_b in read_strip():
    now[a] = books_a
    now[b] = books_b
    known.add(number)
    lines += 1

BATCH = STRIP // 4

def books(room):
    if room not in now:
        now[room] = read_stone(room)
    return now[room]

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
                now[a], now[b] = books(a) - n, books(b) + n
                # the results, not the change: reading this line twice does no harm
                note((letter.id, a, now[a], b, now[b]))
                lines += 1
            written.append(letter)
    if written:
        dry()
    for letter in written:
        confirm(letter)
    # everything on the strip is confirmed now, so it may go once the stone has it
    if lines > STRIP - 2 * BATCH:
        for room, n in now.items():
            carve(room, n)
        cut()
        lines = 0
