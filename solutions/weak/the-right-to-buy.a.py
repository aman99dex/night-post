# Right price, but one move is treated like the next: goods only, also before a day without trade.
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
    n = paper.gap
    a, b = paper.price * paper.down ** n, paper.price * paper.up ** n
    return (worth(b, paper.strike, paper.moves - n, paper.up, paper.down, paper.kind) - worth(a, paper.strike, paper.moves - n, paper.up, paper.down, paper.kind)) / (b - a)
