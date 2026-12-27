# When two lists meet, it only looks whether they already disagree.
class Group:
    def __init__(self, kind=None, inside=None):
        self.up = None
        self.kind = kind
        self.inside = inside

def top(group):
    while group.up:
        group = group.up
    return group

def leads_to(group, goal):
    group = top(group)
    while group.inside:
        group = top(group.inside)
        if group is goal:
            return True
    return False

def join(a, b):
    a, b = top(a), top(b)
    if a is b:
        return True
    if a.kind and b.kind:
        if a.kind != b.kind:
            return False
        b.up = a
        return a.kind != 'list' or None in (top(a.inside).kind, top(b.inside).kind) or top(a.inside).kind == top(b.inside).kind
    if b.kind:
        a, b = b, a
    b.up = a
    return not leads_to(a, a)

def first_mistake(lines):
    groups = {}

    def group(name):
        if name not in groups:
            groups[name] = Group()
        return groups[name]

    def all_are(kind, names):
        return all(join(group(name), Group(kind)) for name in names)

    for number, (what, *names) in enumerate(lines):
        fits = True
        if what == 'is':
            fits = all_are(names[1], names[:1])
        elif what == 'copy':
            fits = join(group(names[0]), group(names[1]))
        elif what == 'add':
            fits = all_are('number', names)
        elif what == 'join':
            fits = all_are('text', names)
        elif what == 'less':
            fits = all_are('number', names[1:]) and all_are('yes/no', names[:1])
        elif what == 'if':
            fits = all_are('yes/no', names)
        elif what == 'pack':
            fits = join(group(names[0]), Group('list', group(names[1])))
        elif what == 'first':
            fits = join(group(names[1]), Group('list', group(names[0])))
        if not fits:
            return number
    return None

while is_open():
    wait()
    program = take()
    line = first_mistake(program.lines)
    if line is None:
        allow(program)
    else:
        stop(program, line)
