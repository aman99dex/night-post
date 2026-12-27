# Asks the two offices that can undo at the same time, and the last one only after both said yes.
# Page: (state, office that said yes, ...). States: 'try', 'last', 'closed'
while is_open():
    letter = next_letter()
    order = letter.order
    soft = [o for o in order.needs if UNDOES[o]]
    hard = [o for o in order.needs if not UNDOES[o]][0]
    p = page(order)
    if letter.says == 'order':
        if p is None:
            write(order, ('try',), [('ask', o) for o in soft])
    elif p[0] == 'try' and letter.office in soft:
        if letter.says == 'no':
            write(order, ('closed',), [('undo', o) for o in soft if o != letter.office] + [('tell', 'sorry')])
        elif letter.office not in p:
            yes = p[1:] + (letter.office,)
            if len(yes) == 2:
                write(order, ('last',) + yes, [('ask', hard)])
            else:
                write(order, ('try',) + yes)
    elif p[0] == 'last' and letter.office == hard:
        if letter.says == 'yes':
            write(order, ('closed',), [('tell', 'done')])
        else:
            write(order, ('closed',), [('undo', o) for o in soft] + [('tell', 'sorry')])
    finish(letter)
