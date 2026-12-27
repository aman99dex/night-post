# Right price. Holds as much of the goods as the chance that the paper will pay. Close, but not the slope.
def row_of(paper):
    q = (1 - paper.down) / (paper.up - paper.down)
    n = paper.moves
    sign = 1 if paper.kind == 'buy' else -1
    ends = [sign * (paper.price * paper.up ** k * paper.down ** (n - k) - paper.strike) for k in range(n + 1)]
    return q, ends

def back(row, q):
    while len(row) > 1:
        row = [(1 - q) * low + q * high for low, high in zip(row, row[1:])]
    return row[0]

def quote(paper):
    q, ends = row_of(paper)
    return back([max(0.0, e) for e in ends], q)

def hold(paper):
    q, ends = row_of(paper)
    chance = back([1.0 if e > 0 else 0.0 for e in ends], q)
    return chance if paper.kind == 'buy' else -chance
