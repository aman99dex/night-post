# one row of answers, filled from small to large: a crate can be used twice
table = [(0, ())] * 200
n = 0
while is_open():
    wait()
    letter = take()
    while n < letter.crates:
        c = crate(n)
        for room in range(c.weight, len(table)):
            worth, picks = table[room - c.weight]
            table[room] = max(table[room], (worth + c.worth, picks + (n,)))
        n += 1
    load(letter, table[letter.limit][1])
