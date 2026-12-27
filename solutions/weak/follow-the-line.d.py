from math import sqrt

while is_open():
    ahead = max(0.6, 0.5 * CART.speed)
    spot = CART.look(ahead)
    bend = 2 * spot.left / (spot.front ** 2 + spot.left ** 2)
    here = abs(CART.look(0).bend)
    speed = CART.top
    if here > 0:
        speed = min(speed, sqrt(0.7 * CART.grip / here))
    CART.drive(speed, bend)
    turn()
