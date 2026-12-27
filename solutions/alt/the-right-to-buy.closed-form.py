# The closed formula, with a spread that fits the two factors. Slopes by small steps.
import math

def below(x):
    # share of a bell curve below x
    t = 1 / (1 + 0.2316419 * abs(x))
    tail = math.exp(-x * x / 2) / math.sqrt(2 * math.pi) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
    return 1 - tail if x > 0 else tail

def worth(price, strike, moves, up, down, kind):
    if moves == 0:
        return max(0, price - strike if kind == 'buy' else strike - price)
    q = (1 - down) / (up - down)
    spread = math.sqrt(q * (1 - q) * moves) * math.log(up / down)
    d1 = math.log(price / strike) / spread + spread / 2
    call = price * below(d1) - strike * below(d1 - spread)
    return call if kind == 'buy' else call - price + strike

def quote(paper):
    return worth(paper.price, paper.strike, paper.moves, paper.up, paper.down, paper.kind)

def hold(paper):
    def at(k, p, moves, strike, kind):
        return worth(p, strike, moves - k, paper.up, paper.down, kind)
    if paper.gap == 1:
        a, b = paper.price * paper.down, paper.price * paper.up
        return (at(1, b, paper.moves, paper.strike, paper.kind) - at(1, a, paper.moves, paper.strike, paper.kind)) / (b - a)
    s = paper.street
    p = [paper.price * paper.down ** 2, paper.price * paper.up * paper.down, paper.price * paper.up ** 2]
    v = [at(2, x, paper.moves, paper.strike, paper.kind) for x in p]
    c = [at(2, x, s.moves, s.strike, 'buy') for x in p]
    v1, v2 = (v[1] - v[0]) / (p[1] - p[0]), (v[2] - v[1]) / (p[2] - p[1])
    c1, c2 = (c[1] - c[0]) / (p[1] - p[0]), (c[2] - c[1]) / (p[2] - p[1])
    k = (v2 - v1) / (c2 - c1)
    return (v1 - k * c1, k)
