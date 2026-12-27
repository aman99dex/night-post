# Builds the paper with the right method, but still weighs every fork with how often the goods rise.
def worth(price, strike, moves, up, down, kind, q):
    sign = 1 if kind == 'buy' else -1
    row = [max(0.0, sign * (price * up ** k * down ** (moves - k) - strike)) for k in range(moves + 1)]
    while len(row) > 1:
        row = [(1 - q) * low + q * high for low, high in zip(row, row[1:])]
    return row[0]

def quote(paper):
    return worth(paper.price, paper.strike, paper.moves, paper.up, paper.down, paper.kind, paper.rises)

def hold(paper):
    a, b = paper.price * paper.down, paper.price * paper.up
    return (worth(b, paper.strike, paper.moves - 1, paper.up, paper.down, paper.kind, paper.rises) - worth(a, paper.strike, paper.moves - 1, paper.up, paper.down, paper.kind, paper.rises)) / (b - a)
