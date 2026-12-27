# Right, but joining two groups goes through every name there is.
def first_mistake(lines):
    of = {}             # name or inner thing -> number of its group
    kind = {}           # group -> kind
    inside = {}         # group -> a thing in this list
    fresh = iter(range(10 ** 9))

    def group(name):
        if name not in of:
            of[name] = next(fresh)
        return of[name]

    def holds(g, goal):
        while g in inside:
            g = group(inside[g])
            if g == goal:
                return True
        return False

    def same(a, b):
        x, y = group(a), group(b)
        if x == y:
            return True
        if kind.get(x, kind.get(y)) != kind.get(y, kind.get(x)):
            return False
        for name in of:
            if of[name] == y:
                of[name] = x
        if y in kind:
            kind[x] = kind[y]
        both = x in inside and y in inside
        if y in inside and not both:
            inside[x] = inside[y]
        if both and not same(inside[x], inside[y]):
            return False
        return not holds(x, x)

    def is_a(name, what, thing=None):
        new = 'new' + str(next(fresh))
        kind[group(new)] = what
        if thing:
            group(thing)
            inside[group(new)] = thing
        return same(name, new)

    for i, (what, *n) in enumerate(lines):
        if what == 'is':
            fits = is_a(n[0], n[1])
        elif what == 'copy':
            fits = same(n[0], n[1])
        elif what == 'add':
            fits = all([is_a(x, 'number') for x in n])
        elif what == 'join':
            fits = all([is_a(x, 'text') for x in n])
        elif what == 'less':
            fits = is_a(n[0], 'yes/no') and is_a(n[1], 'number') and is_a(n[2], 'number')
        elif what == 'if':
            fits = is_a(n[0], 'yes/no')
        elif what == 'pack':
            fits = is_a(n[0], 'list', n[1])
        elif what == 'first':
            fits = is_a(n[1], 'list', n[0])
        else:
            fits = True
        if not fits:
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
