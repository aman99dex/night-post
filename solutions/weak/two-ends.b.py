# Takes the heaviest crate that fits, then the heaviest partner for it.
while is_open():
    wait()
    cart = take()
    crates = cart.crates
    light = crates[0]
    j = len(crates) - 1
    while j > 1 and crates[j] + light > cart.load:
        j -= 1
    room = cart.load - crates[j]
    i = 0
    while i + 1 < j and crates[i + 1] <= room:
        i += 1
    load(cart, i, j)
