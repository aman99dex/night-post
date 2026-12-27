# The memory comes from functools, and the two oldest ways are joined first.
from functools import cache


@cache
def nand(x, y):
    return part(x, y)


undo = {}


def no(x):
    if x in undo:
        return undo[x]
    y = nand(x, x)
    undo[y] = x
    return y


def both(x, y):
    return no(nand(x, y))


def either(x, y):
    return nand(no(x), no(y))


def odd(x, y):
    m = nand(x, y)
    return nand(nand(x, m), nand(m, y))


def deep(x):
    return 0 if isinstance(x, str) else x.steps


@cache
def build(wish):
    if isinstance(wish, str):
        return wish
    kind = wish[0]
    if kind == 'not':
        return no(build(wish[1]))
    if kind == 'if':
        c, x, y = (build(w) for w in wish[1:])
        return either(both(c, x), both(no(c), y))
    row = sorted((build(w) for w in wish[1:]), key=deep)
    rule = both if kind == 'all' else either if kind == 'any' else odd
    while len(row) > 1:
        x, y = row.pop(0), row.pop(0)
        row.append(rule(x, y))
        row.sort(key=deep)
    return row[0]


while is_open():
    o = take()
    hand_in(o, build(o.wish))
