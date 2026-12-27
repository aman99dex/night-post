# Undoes what was done. Asks in the order of the form.
while is_open():
    letter = next_letter()
    order = letter.order
    state = page(order)
    if state is None:
        write(order, 0, [('ask', order.needs[0])])
    elif state >= 0 and letter.office == order.needs[state]:
        if letter.says == 'no':
            write(order, -1, [('undo', o) for o in order.needs[:state]] + [('tell', 'sorry')])
        elif state == 2:
            write(order, -1, [('tell', 'done')])
        else:
            write(order, state + 1, [('ask', order.needs[state + 1])])
    finish(letter)
