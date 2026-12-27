# Right price. Holds all of the goods while the paper would pay, and nothing while it would not.
def worth(price, strike, moves, up, down, kind):
    q = (1 - down) / (up - down)
    sign = 1 if kind == 'buy' else -1
    row = [max(0.0, sign * (price * up ** k * down ** (moves - k) - strike)) for k in range(moves + 1)]
    while len(row) > 1:
        row = [(1 - q) * low + q * high for low, high in zip(row, row[1:])]
    return row[0]

def quote(paper):
    return worth(paper.price, paper.strike, paper.moves, paper.up, paper.down, paper.kind)

def hold(paper):
    if paper.kind == 'buy':
        return 1 if paper.price > paper.strike else 0
    return -1 if paper.price < paper.strike else 0
