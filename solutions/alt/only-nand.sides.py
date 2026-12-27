# Every value is a pair: a wire, and True if it must still be turned round.
from collections import deque
from functools import reduce

made = {}


def join(x, y):
    key = frozenset((x, y))
    if key not in made:
        made[key] = part(x, y)
    return made[key]


def plain(v):
    wire, turned = v
    return join(wire, wire) if turned else wire


def turn(v):
    return v[0], not v[1]


def both(p, q):
    return join(plain(p), plain(q)), True


def either(p, q):
    return turn(both(turn(p), turn(q)))


def odd(p, q):
    (x, s), (y, t) = p, q
    m = join(x, y)
    return join(join(x, m), join(y, m)), s != t


def tree(rule, row):
    row = deque(row)
    while len(row) > 1:
        row.append(rule(row.popleft(), row.popleft()))
    return row[0]


def build(wish):
    match wish:
        case str():
            return wish, False
        case ('not', x):
            return turn(build(x))
        case ('if', c, x, y):
            c = build(c)
            return either(both(c, build(x)), both(turn(c), build(y)))
        case (kind, *rest):
            return tree({'all': both, 'any': either, 'odd': odd}[kind], [build(x) for x in rest])


while is_open():
    order = take()
    made.clear()
    hand_in(order, plain(build(order.wish)))
