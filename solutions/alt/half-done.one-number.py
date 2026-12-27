# The page is one number, the step, and at the end a word.
def plan(order):
    return sorted(order.needs, key=lambda o: not UNDOES[o])

while is_open():
    l = next_letter()
    o = l.order
    p = page(o)
    offices = plan(o)
    if l.says == 'order':
        if p is None:
            write(o, 0, [('ask', offices[0])])
    elif isinstance(p, int):
        if l.office == offices[p]:
            if l.says == 'yes':
                if p == 2:
                    write(o, 'done', [('tell', 'done')])
                else:
                    write(o, p + 1, [('ask', offices[p + 1])])
            else:
                write(o, 'sorry', [('undo', x) for x in offices[:p]] + [('tell', 'sorry')])
    finish(l)
