# Memoised recursion for the price. Delta and gamma by nudging the price, as a desk does it.
from functools import cache

@cache
def worth(price, strike, moves, up, down, kind):
    if moves == 0:
        return max(0, price - strike) if kind == 'buy' else max(0, strike - price)
    q = (1 - down) / (up - down)
    return (q * worth(round(price * up, 7), strike, moves - 1, up, down, kind)
            + (1 - q) * worth(round(price * down, 7), strike, moves - 1, up, down, kind))

def quote(paper):
    return worth(paper.price, paper.strike, paper.moves, paper.up, paper.down, paper.kind)

def greeks(paper, strike, moves, kind):
    n = paper.gap
    hi, lo = paper.price * paper.up ** n, paper.price * paper.down ** n
    a = worth(lo, strike, moves - n, paper.up, paper.down, kind)
    b = worth(paper.price, strike, moves - n, paper.up, paper.down, kind)
    c = worth(hi, strike, moves - n, paper.up, paper.down, kind)
    delta = (c - a) / (hi - lo)
    gamma = (c - b) / (hi - paper.price) - (b - a) / (paper.price - lo)
    return delta, gamma

def hold(paper):
    delta, gamma = greeks(paper, paper.strike, paper.moves, paper.kind)
    if paper.gap == 1:
        return delta
    other_delta, other_gamma = greeks(paper, paper.street.strike, paper.street.moves, 'buy')
    n = gamma / other_gamma if other_gamma else 0
    return delta - n * other_delta, n
