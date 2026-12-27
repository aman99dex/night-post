# Brings all lines between two jumps in one trip, but still walks round every loop.
STEP = {'+': 'add', '-': 'sub', '*': 'mul', '//': 'div', '<': 'less', '==': 'same'}

def steps_for(value):
    # The steps that leave this value on the tray.
    if isinstance(value, int):
        return [('push', value)]
    if isinstance(value, str):
        return [('load', value)]
    if value[0] == 'gauge':
        return [('gauge',)]
    if value[0] == 'ring':
        return steps_for(value[1]) + [('ring',)]
    return steps_for(value[1]) + steps_for(value[2]) + [(STEP[value[0]],)]

def is_yes(order, test):
    what = test[0] if isinstance(test, tuple) else ''
    if what == 'and':
        return is_yes(order, test[1]) and is_yes(order, test[2])
    if what == 'or':
        return is_yes(order, test[1]) or is_yes(order, test[2])
    if what == 'not':
        return not is_yes(order, test[1])
    return run(order, steps_for(test)) != 0

def do(order, lines):
    # Walks through the lines. Returns True after a break.
    steps = []
    for line in lines:
        what = line[0]
        if what in ('if', 'while', 'break') and steps:
            run(order, steps)
            steps = []
        if what == 'let':
            steps += steps_for(line[2]) + [('save', line[1])]
        elif what == 'say':
            steps += steps_for(line[1]) + [('say',)]
        elif what == 'do':
            steps += steps_for(line[1]) + [('drop',)]
        elif what == 'if':
            if do(order, line[2] if is_yes(order, line[1]) else line[3]):
                return True
        elif what == 'while':
            while is_yes(order, line[1]):
                if do(order, line[2]):
                    break
        elif what == 'break':
            return True
    if steps:
        run(order, steps)
    return False

while is_open():
    wait()
    order = take()
    do(order, order.program)
    finish(order)
