# Looks only in the square of the rider, and further out only if that square is empty.
SIDE = 500
squares = {}
where = {}

def square(x, y):
    return x // SIDE, y // SIDE

def leave(cart):
    x, y, _ = where.pop(cart)
    squares[square(x, y)].discard(cart)

def choose(px, py, r):
    cx, cy = square(px, py)
    best = None
    for a in range(cx - r, cx + r + 1):
        for b in range(cy - r, cy + r + 1):
            for cart in list(squares.get((a, b), ())):
                x, y, seen = where[cart]
                if now() - seen > EVERY:
                    leave(cart)
                    continue
                way = (x - px) ** 2 + (y - py) ** 2
                if best is None or way < best_way:
                    best, best_way = cart, way
    return best

def nearest(px, py):
    for r in range(0, CITY // SIDE + 1):
        cart = choose(px, py, r)
        if cart is not None:
            return cart

while is_open():
    wait()
    m = take()
    if m.kind == 'here':
        if m.cart in where:
            leave(m.cart)
        where[m.cart] = (m.x, m.y, m.at)
        squares.setdefault(square(m.x, m.y), set()).add(m.cart)
    else:
        cart = nearest(m.x, m.y)
        while cart is not None:
            leave(cart)
            if send(m, cart):
                break
            cart = nearest(m.x, m.y)
