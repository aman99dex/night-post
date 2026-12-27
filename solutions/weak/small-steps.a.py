# Every part is built alone, and its jumps count from its own beginning.
STEP = {'+': 'add', '-': 'sub', '*': 'mul', '//': 'div', '<': 'less', '==': 'same'}

def value(v):
    if isinstance(v, int):
        return [('push', v)]
    if isinstance(v, str):
        return [('load', v)]
    if v[0] == 'gauge':
        return [('gauge',)]
    if v[0] in ('ring', 'not'):
        return value(v[1]) + [(v[0],)]
    a, b = value(v[1]), value(v[2])
    if v[0] == 'and':
        return a + [('jump_if_not', len(a) + len(b) + 2)] + b + [('jump', len(a) + len(b) + 3), ('push', 0)]
    if v[0] == 'or':
        return a + [('jump_if_not', len(a) + 3), ('push', 1), ('jump', len(a) + len(b) + 3)] + b
    return a + b + [(STEP[v[0]],)]

def block(lines):
    steps = []
    for line in lines:
        here = len(steps)
        if line[0] == 'let':
            steps += value(line[2]) + [('save', line[1])]
        elif line[0] == 'say':
            steps += value(line[1]) + [('say',)]
        elif line[0] == 'do':
            steps += value(line[1]) + [('drop',)]
        elif line[0] == 'if':
            test, yes, no = value(line[1]), block(line[2]), block(line[3])
            other = here + len(test) + len(yes) + 2
            steps += test + [('jump_if_not', other)] + yes + [('jump', other + len(no))] + no
        elif line[0] == 'while':
            test, body = value(line[1]), block(line[2])
            end = here + len(test) + len(body) + 2
            body = [('jump', end) if step == ('break',) else step for step in body]
            steps += test + [('jump_if_not', end)] + body + [('jump', here)]
        elif line[0] == 'break':
            steps.append(('break',))
    return steps

while is_open():
    wait()
    order = take()
    run(order, block(order.program))
    finish(order)
