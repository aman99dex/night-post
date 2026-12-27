# Knows how to undo, but keeps the state of the orders in memory.
def plan(order):
    return sorted(order.needs, key=lambda office: not UNDOES[office])

at = {}
while is_open():
    letter = next_letter()
    order = letter.order
    steps = plan(order)
    n = at.get(order.id, 0)
    if letter.says == 'order':
        post(order, 'ask', steps[0])
        at[order.id] = 0
    elif n < 3 and letter.office == steps[n]:
        if letter.says == 'no':
            for office in steps[:n]:
                post(order, 'undo', office)
            post(order, 'tell', 'sorry')
            at[order.id] = 9
        elif n == 2:
            post(order, 'tell', 'done')
            at[order.id] = 9
        else:
            post(order, 'ask', steps[n + 1])
            at[order.id] = n + 1
    finish(letter)
