# Another way: turn as much as the line itself turns, and add a little for every mistake.
from math import sqrt

def safe_speed():
    best = CART.top
    for d in range(12):
        bend = abs(CART.look(d).bend)
        if bend > 0.01:
            corner = 0.6 * CART.grip / bend
            best = min(best, sqrt(corner + 2 * 0.6 * CART.brake * max(0, d - 1)))
    return best

while is_open():
    v = max(CART.speed, 1)
    here = CART.look(0)
    soon = CART.look(0.25 * v)
    lean = (CART.look(0.3).left - here.left) / 0.3
    CART.drive(safe_speed(), soon.bend + 6 / v ** 2 * here.left + 4 / v * lean)
    turn()
