wall = []

def quote(market):
    global wall
    if market.beat == 0:
        wall = []
    wall.append(market.seen)
    wall = wall[-11:]

    steps = [abs(b - a) for a, b in zip(wall, wall[1:])]
    move = sum(steps) / len(steps) if steps else 1

    half = 3 + 3 * move                         # a fast price needs a wide gap
    middle = market.seen - 1.5 * market.position    # too many lots: ask less, bid less
    return round(middle - half), round(middle + half)
