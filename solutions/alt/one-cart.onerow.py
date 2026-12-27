# one row for each letter, filled from the top down
while is_open():
    wait()
    letter = take()
    row = [(0, ())] * (letter.limit + 1)
    for n in range(letter.crates):
        c = crate(n)
        for room in range(letter.limit, c.weight - 1, -1):
            worth, picks = row[room - c.weight]
            if worth + c.worth > row[room][0]:
                row[room] = (worth + c.worth, picks + (n,))
    load(letter, row[-1][1])
