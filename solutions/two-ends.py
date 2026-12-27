while is_open():
    wait()
    cart = take()
    crates = cart.crates
    i, j = 0, len(crates) - 1
    light, heavy = crates[i], crates[j]
    best, pair = 0, None
    while i < j:
        total = light + heavy
        if total <= cart.load:
            if total > best:
                best, pair = total, (i, j)
            i += 1
            light = crates[i]
        else:
            j -= 1
            heavy = crates[j]
    load(cart, pair[0], pair[1])
