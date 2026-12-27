# No random guesses at all: one number of belief for every half square of the house.
S = 2
belief = {(x, y): 1.0 for x in range(WIDTH * S) for y in range(HEIGHT * S) if is_free((x + 0.5) / S, (y + 0.5) / S)}
cells = list(belief)
spots = [((x + 0.5) / S, (y + 0.5) / S) for x, y in cells]
left_x = left_y = 0

while is_open():
    turn = walk()
    left_x += turn.east * S
    left_y += turn.south * S
    dx, dy = round(left_x), round(left_y)
    left_x -= dx
    left_y -= dy
    fit = fits(spots)
    new = {}
    for i in range(len(cells)):
        x, y = cells[i]
        a, b = x - dx, y - dy
        old = belief.get((a, b), 0) * 0.6
        for near in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
            old += belief.get(near, 0) * 0.1
        new[x, y] = (old + 0.0001) * fit[i]
    total = sum(new.values())
    belief = {c: p / total for c, p in new.items()}
    a, b = max(belief, key=belief.get)
    mass = mx = my = 0
    for (x, y), p in belief.items():
        if abs(x - a) + abs(y - b) < 4:
            mass += p
            mx += p * x
            my += p * y
    if mass > 0.8:
        say((mx / mass + 0.5) / S, (my / mass + 0.5) / S)
