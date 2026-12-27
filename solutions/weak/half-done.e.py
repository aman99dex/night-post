# Asks all three at once to save time, and undoes if one refuses.
while is_open():
    letter = next_letter()
    order = letter.order
    state = page(order)
    if state is None:
        write(order, ('', 0), [('ask', o) for o in order.needs])
    elif state[1] < 3 and letter.office and letter.office not in state[0]:
        if letter.says == 'no':
            write(order, ('', 9), [('undo', o) for o in order.needs] + [('tell', 'sorry')])
        else:
            n = state[1] + 1
            write(order, (state[0] + letter.office + ' ', n), [('tell', 'done')] if n == 3 else [])
    finish(letter)
