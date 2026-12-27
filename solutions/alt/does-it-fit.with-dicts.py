# Kinds are plain texts and tuples. Unknown kinds are numbers, and one dict says what each number stands for.
def first_mistake(lines):
    of = {}             # name -> its kind, perhaps an unknown one
    known = {}          # unknown -> what it turned out to be
    fresh = iter(range(10 ** 9))

    def look(kind):
        while isinstance(kind, int) and kind in known:
            kind = known[kind]
        return kind

    def name(n):
        if n not in of:
            of[n] = next(fresh)
        return of[n]

    def holds(kind, x):
        kind = look(kind)
        return kind == x or (isinstance(kind, tuple) and holds(kind[1], x))

    def same(a, b):
        a, b = look(a), look(b)
        if a == b:
            return True
        if isinstance(a, int):
            if holds(b, a):
                return False
            known[a] = b
            return True
        if isinstance(b, int):
            return same(b, a)
        if isinstance(a, tuple) and isinstance(b, tuple):
            return same(a[1], b[1])
        return False

    rules = {
        'is': lambda a, kind: same(name(a), kind),
        'hear': lambda a: True,
        'copy': lambda a, b: same(name(a), name(b)),
        'add': lambda *n: all([same(name(x), 'number') for x in n]),
        'join': lambda *n: all([same(name(x), 'text') for x in n]),
        'less': lambda a, b, c: all([same(name(a), 'yes/no'), same(name(b), 'number'), same(name(c), 'number')]),
        'if': lambda a: same(name(a), 'yes/no'),
        'else': lambda: True,
        'end': lambda: True,
        'pack': lambda a, b: same(name(a), ('list', name(b))),
        'first': lambda a, b: same(name(b), ('list', name(a))),
    }
    for i, line in enumerate(lines):
        if not rules[line[0]](*line[1:]):
            return i
    return None

while is_open():
    wait()
    program = take()
    line = first_mistake(program.lines)
    if line is None:
        allow(program)
    else:
        stop(program, line)
