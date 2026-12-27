# The page of an order is a pair:
#   ('asking', n): office n of the plan has a letter from us, the ones before it said yes
#   ('closed', 0): the reader has an answer and nothing more will happen
def plan(order):
    # the office that cannot undo goes last
    return sorted(order.needs, key=lambda office: not UNDOES[office])

while is_open():
    letter = next_letter()
    order = letter.order
    state = page(order)
    steps = plan(order)
    if state is None:
        write(order, ('asking', 0), [('ask', steps[0])])
    elif state[0] == 'asking' and letter.office == steps[state[1]]:
        n = state[1]
        if letter.says == 'no':
            write(order, ('closed', 0), [('undo', office) for office in steps[:n]] + [('tell', 'sorry')])
        elif n == 2:
            write(order, ('closed', 0), [('tell', 'done')])
        else:
            write(order, ('asking', n + 1), [('ask', steps[n + 1])])
    finish(letter)
