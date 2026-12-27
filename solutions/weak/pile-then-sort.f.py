# Fills its memory to the brim, then puts everything into one big pile.
mem = {}
pile = None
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
            pile = merge(p, pile) if pile else p
        done(l)
    else:
        b = l.book
        answer(l, mem[b] if b in mem else look(pile, b) if pile else None)
