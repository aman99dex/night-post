while is_open():
    ahead = max(0.6, 0.5 * CART.speed)
    spot = CART.look(ahead)
    bend = 2 * spot.left / (spot.front ** 2 + spot.left ** 2)
    CART.drive(1.3, bend)
    turn()
