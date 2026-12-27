SIDE = 400              # metres: small squares, so each one holds few carts
squares = {}            # (column, row) -> the carts in that square
where = {}              # cart -> (x, y, tick of its last message)

def square(x, y):
    return x // SIDE, y // SIDE

def leave(cart):
    if cart in where:
        x, y, _ = where.pop(cart)
        squares[square(x, y)].discard(cart)

def ring(cx, cy, r):
    if r == 0:
        return [(cx, cy)]
    side = range(-r, r + 1)
    cells = [(cx + d, cy + e) for d in side for e in (-r, r)]
    cells += [(cx + e, cy + d) for d in range(-r + 1, r) for e in (-r, r)]
    last = CITY // SIDE
    return [(a, b) for a, b in cells if 0 <= a <= last and 0 <= b <= last]

def nearest(px, py):
    cx, cy = square(px, py)
    edge = min(px - cx * SIDE, py - cy * SIDE, (cx + 1) * SIDE - px, (cy + 1) * SIDE - py)
    best, best_way, r = None, None, 0
    # Everything outside ring r is further away than edge + r * SIDE.
    while r <= CITY // SIDE and (best is None or best_way > edge + (r - 1) * SIDE):
        for cell in ring(cx, cy, r):
            for cart in list(squares.get(cell, ())):
                x, y, seen = where[cart]
                if now() - seen > EVERY:
                    leave(cart)
                    continue
                way = ((x - px) ** 2 + (y - py) ** 2) ** 0.5
                if best is None or way < best_way:
                    best, best_way = cart, way
        r += 1
    return best

while is_open():
    wait()
    m = take()
    if m.kind == 'here':
        old = where.get(m.cart)
        new = square(m.x, m.y)
        if old is None or square(old[0], old[1]) != new:
            leave(m.cart)
            squares.setdefault(new, set()).add(m.cart)
        where[m.cart] = (m.x, m.y, m.at)
    else:
        while True:
            cart = nearest(m.x, m.y)
            if cart is None:
                break
            leave(cart)
            if send(m, cart):
                break
