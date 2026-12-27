# One small pile that grows, and one big pile that swallows it now and then. No holes.
mem = {}
big = small = None
CAP = int(MEMORY * .95)
while is_open():
    wait()
    l = take()
    if l.what == 'write':
        mem[l.book] = l.hall
        if len(mem) >= CAP:
            c = sorted(mem.items())
            mem.clear()
            p = bind(c)
            c = None
            small = merge(p, small) if small else p
            if small.cards > 600:
                big = merge(small, big) if big else small
                small = None
        done(l)
    else:
        b = l.book
        h = mem.get(b)
        if h is None and small:
            h = look(small, b)
        if h is None and big:
            h = look(big, b)
        answer(l, h)
