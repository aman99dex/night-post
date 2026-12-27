# Find the best place once. After that, count the steps and correct a little.
places = [(x + 0.5, y + 0.5) for x in range(WIDTH) for y in range(HEIGHT) if is_free(x, y)]
place = None

while is_open():
    turn = walk()
    if place:
        x, y = place[0] + turn.east, place[1] + turn.south
        near = [(x + a * 0.3, y + b * 0.3) for a in range(-3, 4) for b in range(-3, 4)]
    else:
        near = places
    fit = fits(near)
    place = near[fit.index(max(fit))]
    say(*place)
