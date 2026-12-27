# textbook, LC167 style, two reads per step
def closest(a, limit):
    left, right = 0, len(a) - 1
    best = -1
    pair = (0, 1)
    while left < right:
        s = a[left] + a[right]
        if s == limit:
            return (left, right)
        if s < limit:
            if s > best:
                best, pair = s, (left, right)
            left += 1
        else:
            right -= 1
    return pair
while is_open():
    wait()
    cart = take()
    i, j = closest(cart.crates, cart.load)
    load(cart, i, j)
