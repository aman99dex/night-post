# Every pair, but stops a row early once it is too heavy.
while is_open():
    wait()
    cart = take()
    crates = cart.crates
    best = 0
    for i in range(len(crates)):
        a = crates[i]
        for j in range(i + 1, len(crates)):
            total = a + crates[j]
            if total > cart.load:
                break
            if total > best:
                best, pair = total, (i, j)
    load(cart, pair[0], pair[1])
