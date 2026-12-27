# precedence climbing by levels: one function per level of the table (textbook recursive descent)
def read(p, binds, front):
    levels = {}
    for m, (n, side) in binds.items(): levels.setdefault(n, [set(), side])[0].add(m)
    order = sorted(levels)
    pos = 0
    def atom():
        nonlocal pos
        if pos >= len(p): raise ValueError(pos)
        t = p[pos]
        if t == '(':
            pos += 1
            x = level(0)
            if pos >= len(p) or p[pos] != ')': raise ValueError(pos)
            pos += 1
            return x
        if t in front:
            pos += 1
            k = 0
            while k < len(order) and order[k] < front[t]: k += 1
            return (t, level(k))
        if t in binds or t == ')': raise ValueError(pos)
        pos += 1
        return t
    def level(k):
        nonlocal pos
        if k == len(order): return atom()
        marks, side = levels[order[k]]
        x = level(k + 1)
        if side == 'left':
            while pos < len(p) and p[pos] in marks:
                m = p[pos]; pos += 1
                x = (m, x, level(k + 1))
            return x
        if pos < len(p) and p[pos] in marks:
            m = p[pos]; pos += 1
            return (m, x, level(k))
        return x
    x = level(0)
    if pos < len(p): raise ValueError(pos)
    return x
while is_open():
    wait(); o = take()
    try: t = read(o.pieces, o.binds, o.front)
    except ValueError as e: refuse(o, e.args[0]); continue
    hand_in(o, t)
