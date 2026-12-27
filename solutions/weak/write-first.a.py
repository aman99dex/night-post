# Safe, but dries the ink for every single letter.
now = {}
known = set()
lines = 0
for number, a, books_a, b, books_b in read_strip():
    now[a] = books_a
    now[b] = books_b
    known.add(number)
    lines += 1

def books(room):
    if room not in now:
        now[room] = read_stone(room)
    return now[room]

while is_open():
    wait()
    letter = take()
    if letter.what == 'count':
        answer(letter, books(letter.room))
        continue
    if letter.id not in known:
        a, b, n = letter.a, letter.b, letter.books
        now[a], now[b] = books(a) - n, books(b) + n
        note((letter.id, a, now[a], b, now[b]))
        dry()
        lines += 1
    confirm(letter)
    if lines > STRIP - 5:
        for room, n in now.items():
            carve(room, n)
        cut()
        lines = 0
