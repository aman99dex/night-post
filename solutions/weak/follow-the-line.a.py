from math import sqrt

def safe_speed():
    best = CART.top
    for d in range(12):
        bend = abs(CART.look(d).bend)
        if bend > 0:
            corner = 0.7 * CART.grip / bend
            best = min(best, sqrt(corner + 2 * 0.7 * CART.brake * max(0, d - 0.5)))
    return best

while is_open():
    spot = CART.look(0.6)
    bend = 2 * spot.left / (spot.front ** 2 + spot.left ** 2)
    CART.drive(safe_speed(), bend)
    turn()
