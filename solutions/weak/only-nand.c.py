# Undoes and pairs, but builds the same thing again when it is needed again.
made = {}           # two wires -> the part that joins them
opposite = {}       # a wire -> the wire that always says the other thing


def join(x, y):
    """One part."""
    return part(x, y)


def no(x):
    if x in opposite:
        return opposite[x]          # turning it back costs nothing
    turned = join(x, x)
    opposite[turned] = x
    return turned


def both(x, y):
    return no(join(x, y))


def either(x, y):
    return join(no(x), no(y))


def odd(x, y):
    middle = join(x, y)
    return join(join(x, middle), join(y, middle))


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
