# Every part gives back its own list. Jumps name a label first, and the labels become numbers at the end.
STEP = {'+': 'add', '-': 'sub', '*': 'mul', '//': 'div', '<': 'less', '==': 'same'}
count = 0

def label():
    global count
    count += 1
    return ('label', count)

def value(v):
    if isinstance(v, int):
        return [('push', v)]
    if isinstance(v, str):
        return [('load', v)]
    op, *parts = v
    if op == 'gauge':
        return [('gauge',)]
    if op in ('ring', 'not'):
        return value(parts[0]) + [(op,)]
    if op in ('and', 'or'):
        other, end = label(), label()
        if op == 'and':
            yes, no = value(parts[1]), [('push', 0)]
        else:
            yes, no = [('push', 1)], value(parts[1])
        return value(parts[0]) + [('jump_if_not', other)] + yes + [('jump', end), other] + no + [end]
    return value(parts[0]) + value(parts[1]) + [(STEP[op],)]

def block(lines, out=None):
    steps = []
    for line in lines:
        match line:
            case ('let', name, v):
                steps += value(v) + [('save', name)]
            case ('say', v):
                steps += value(v) + [('say',)]
            case ('do', v):
                steps += value(v) + [('drop',)]
            case ('if', test, yes, no):
                other, end = label(), label()
                steps += value(test) + [('jump_if_not', other)] + block(yes, out) + [('jump', end), other] + block(no, out) + [end]
            case ('while', test, body):
                again, end = label(), label()
                steps += [again] + value(test) + [('jump_if_not', end)] + block(body, end) + [('jump', again), end]
            case ('break',):
                steps.append(('jump', out))
    return steps

def settle(steps):
    where, flat = {}, []
    for step in steps:
        if step[0] == 'label':
            where[step] = len(flat)
        else:
            flat.append(step)
    return [(step[0], where[step[1]]) if step[0] in ('jump', 'jump_if_not') else step for step in flat]

while is_open():
    wait()
    order = take()
    run(order, settle(block(order.program)))
    finish(order)
