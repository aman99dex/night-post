from math import sqrt
while is_open():
    v = max(CART.speed, 0.5)
    want = CART.top
    # slow down in time for every bend in sight
    d = 0.0
    stop = v * v / (2 * CART.brake) + 0.5 * v + 0.5
    while d < stop:
        b = abs(CART.look(d).bend)
        if b > 0.001:
            safe = sqrt(0.75 * CART.grip / b)
            want = min(want, sqrt(safe * safe + 2 * 0.7 * CART.brake * max(0, d - 0.15 * v)))
        d += 0.25
    ahead = max(0.4, 0.4 * v)
    s = CART.look(ahead)
    far2 = s.front ** 2 + s.left ** 2
    CART.drive(want, 2 * s.left / far2)
    turn()
