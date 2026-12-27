# Knowledge flows both ways through a copy, but only if one side is known already.
def first_mistake(lines):
    kind = {}
    for number, line in enumerate(lines):
        what, *names = line
        want = {}
        if what == 'is':
            want[names[0]] = names[1]
        elif what == 'add':
            want = {name: 'number' for name in names}
        elif what == 'join':
            want = {name: 'text' for name in names}
        elif what == 'less':
            want = {names[0]: 'yes/no', names[1]: 'number', names[2]: 'number'}
        elif what == 'if':
            want[names[0]] = 'yes/no'
        elif what == 'copy':
            for one, other in (names, names[::-1]):
                if one in kind:
                    want[other] = kind[one]
        elif what == 'pack':
            want[names[0]] = ('list', kind.get(names[1]))
        elif what == 'first' and names[1] in kind and kind[names[1]][1]:
            want[names[0]] = kind[names[1]][1]
        for name in want:
            if kind.get(name, want[name]) != want[name]:
                return number
            kind[name] = want[name]
    return None

while is_open():
    wait()
    program = take()
    line = first_mistake(program.lines)
    if line is None:
        allow(program)
    else:
        stop(program, line)
