# Everything but the odd one, which is built from its meaning.
made = {}           # two wires -> the part that joins them
opposite = {}       # a wire -> the wire that always says the other thing


def join(x, y):
    """One part, but never the same part twice."""
    if (x, y) not in made:
        made[x, y] = made[y, x] = part(x, y)
    return made[x, y]


def no(x):
    if x not in opposite:
        turned = join(x, x)
        opposite[x] = turned
        opposite[turned] = x        # turning it back costs nothing
    return opposite[x]


def both(x, y):
    return no(join(x, y))


def either(x, y):
    return join(no(x), no(y))


def odd(x, y):
    return either(both(x, no(y)), both(no(x), y))


RULES = {'all': both, 'any': either, 'odd': odd}


def in_pairs(rule, wires):
    """Pairs, then pairs of pairs: a flat tree and not a long row."""
    if len(wires) == 1:
        return wires[0]
    middle = len(wires) // 2
    return rule(in_pairs(rule, wires[:middle]), in_pairs(rule, wires[middle:]))


def build(wish):
    if isinstance(wish, str):
        return wish
    kind, *rest = wish
    wires = [build(x) for x in rest]
    if kind == 'not':
        return no(wires[0])
    if kind == 'if':
        c, x, y = wires
        return either(both(c, x), both(no(c), y))
    return in_pairs(RULES[kind], wires)


while is_open():
    order = take()
    made.clear()
    opposite.clear()
    hand_in(order, build(order.wish))
