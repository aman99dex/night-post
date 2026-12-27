# Keeps no pages at all. The answer itself says which office comes next, and asking twice does no harm.
while is_open():
    l = next_letter()
    o = l.order
    steps = sorted(o.needs, key=lambda x: not UNDOES[x])
    if l.says == 'order':
        post(o, 'ask', steps[0])
    else:
        i = steps.index(l.office)
        if l.says == 'no':
            for x in steps[:i]:
                post(o, 'undo', x)
            post(o, 'tell', 'sorry')
        elif i == 2:
            post(o, 'tell', 'done')
        else:
            post(o, 'ask', steps[i + 1])
    finish(l)
