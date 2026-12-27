# Writes the page first, then posts the letters one by one.
def plan(order):
    return sorted(order.needs, key=lambda office: not UNDOES[office])

while is_open():
    letter = next_letter()
    order = letter.order
    state = page(order)
    steps = plan(order)
    if state is None:
        write(order, 0)
        post(order, 'ask', steps[0])
    elif state >= 0 and letter.office == steps[state]:
        if letter.says == 'no':
            write(order, -1)
            for office in steps[:state]:
                post(order, 'undo', office)
            post(order, 'tell', 'sorry')
        elif state == 2:
            write(order, -1)
            post(order, 'tell', 'done')
        else:
            write(order, state + 1)
            post(order, 'ask', steps[state + 1])
    finish(letter)
