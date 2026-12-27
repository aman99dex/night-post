# Measures the way from every cart, but only from those that wrote lately.
carts = {}
while is_open():
    wait()
    m = take()
    if m.kind == 'here':
        carts[m.cart] = (m.x, m.y, m.at)
    else:
        near = [((x - m.x) ** 2 + (y - m.y) ** 2, cart) for cart, (x, y, seen) in carts.items() if now() - seen <= EVERY]
        near.sort()
        for _, cart in near:
            del carts[cart]
            if send(m, cart):
                break
