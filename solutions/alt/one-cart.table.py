# bottom-up 2D table with walk back
crates = []
table = [[0] * 161]
while is_open():
    wait()
    letter = take()
    while len(crates) < letter.crates:
        c = crate(len(crates))
        crates.append((c.weight, c.worth))
        prev = table[-1]
        row = prev[:]
        for room in range(c.weight, 161):
            row[room] = max(prev[room], prev[room - c.weight] + c.worth)
        table.append(row)
    room = letter.limit
    cart = []
    for k in range(letter.crates, 0, -1):
        if table[k][room] != table[k - 1][room]:
            cart.append(k - 1)
            room -= crates[k - 1][0]
    load(letter, cart)
