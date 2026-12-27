# For each crate, searches the list for its best partner.
from bisect import bisect_right
while is_open():
    wait()
    cart = take()
    crates = cart.crates
    best = 0
    for i in range(len(crates) - 1):
        a = crates[i]
        j = bisect_right(crates, cart.load - a, i + 1) - 1
        if j > i:
            total = a + crates[j]
            if total > best:
                best, pair = total, (i, j)
    load(cart, pair[0], pair[1])
