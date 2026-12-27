# Counts the times an office said yes. Three times yes is done.
def plan(order):
    return sorted(order.needs, key=lambda office: not UNDOES[office])

while is_open():
    letter = next_letter()
    order = letter.order
    steps = plan(order)
    if letter.says == 'order':
        write(order, 0, [('ask', steps[0])])
    elif letter.says == 'yes':
        n = page(order) + 1
        if n >= 3:
            write(order, n, [('tell', 'done')])
        else:
            write(order, n, [('ask', steps[n])])
    else:
        write(order, 0, [('undo', o) for o in steps if UNDOES[o]] + [('tell', 'sorry')])
    finish(letter)
