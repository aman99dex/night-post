# Every half is worked out twice, once for each carry, and the right one is chosen.
def choose(c, x, y):
    return either(both(c, x), both(flip(c), y))

def add(a, b):
    """Gives (sum, carry) for no carry coming in, and the same for one coming in."""
    if len(a) == 1:
        x, y = a[0], b[0]
        h = odd(x, y)
        return ([h], both(x, y)), ([flip(h)], either(x, y))
    m = len(a) // 2
    low, high = add(a[:m], b[:m]), add(a[m:], b[m:])
    out = []
    for digits, c in low:
        n = flip(c)
        pick = lambda x, y: either(both(c, x), both(n, y))
        out.append((digits + [pick(x, y) for x, y in zip(high[1][0], high[0][0])], pick(high[1][1], high[0][1])))
    return out

def build(board):
    less = board.less
    zero, one = add(list(board.a), [odd(x, less) for x in board.b])
    return [choose(less, x, y) for x, y in zip(one[0], zero[0])]
