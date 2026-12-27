def worth(price, strike, moves, up, down, kind):
    # Walk back from the end. At each fork, goods and coins can copy both ways,
    # and what the copy costs does not depend on how often the goods rise.
    q = (1 - down) / (up - down)
    sign = 1 if kind == 'buy' else -1
    row = [max(0.0, sign * (price * up ** k * down ** (moves - k) - strike))
           for k in range(moves + 1)]
    while len(row) > 1:
        row = [(1 - q) * low + q * high for low, high in zip(row, row[1:])]
    return row[0]

def quote(paper):
    return worth(paper.price, paper.strike, paper.moves, paper.up, paper.down, paper.kind)

def slopes(places, values):
    return [(values[i + 1] - values[i]) / (places[i + 1] - places[i])
            for i in range(len(places) - 1)]

def hold(paper):
    gap, up, down = paper.gap, paper.up, paper.down
    places = [paper.price * up ** k * down ** (gap - k) for k in range(gap + 1)]
    ours = slopes(places, [worth(p, paper.strike, paper.moves - gap, up, down, paper.kind)
                           for p in places])
    if gap == 1:
        return ours[0]
    # Three places: the goods give a straight line, so the bend must come from the street.
    street = paper.street
    theirs = slopes(places, [worth(p, street.strike, street.moves - gap, up, down, 'buy')
                             for p in places])
    papers = (ours[1] - ours[0]) / (theirs[1] - theirs[0])
    return ours[0] - papers * theirs[0], papers
