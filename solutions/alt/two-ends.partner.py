# for each light crate, the partner only moves left
while is_open():
    wait()
    cart = take()
    a = list(cart.crates)
    j = len(a) - 1
    best, pair = -1, None
    for i, x in enumerate(a):
        while j > i and x + a[j] > cart.load:
            j -= 1
        if j <= i:
            break
        if x + a[j] > best:
            best, pair = x + a[j], (i, j)
    load(cart, *pair)
