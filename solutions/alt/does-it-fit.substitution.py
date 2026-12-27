# textbook: Hindley-Milner style substitution dict, resolved recursively, no path compression
def walk(t, s):
    while isinstance(t, str) and t in s: t = s[t]
    return t
def occurs(name, t, s):
    t = walk(t, s)
    if t == name: return True
    return isinstance(t, tuple) and len(t) == 2 and occurs(name, t[1], s)
def unify(a, b, s):
    a, b = walk(a, s), walk(b, s)
    if a == b: return True
    if isinstance(a, str):
        if occurs(a, b, s): return False
        s[a] = b; return True
    if isinstance(b, str): return unify(b, a, s)
    if len(a) != len(b): return False
    if len(a) == 1: return a[0] == b[0]
    return unify(a[1], b[1], s)
N, X, Y = ('number',), ('text',), ('yes/no',)
def rules(line):
    match line:
        case ('is', a, k): return [(a, (k,))]
        case ('copy', a, b): return [(a, b)]
        case ('add', a, b, c): return [(a, N), (b, N), (c, N)]
        case ('join', a, b, c): return [(a, X), (b, X), (c, X)]
        case ('less', a, b, c): return [(a, Y), (b, N), (c, N)]
        case ('if', a): return [(a, Y)]
        case ('pack', a, b): return [(a, ('list', b))]
        case ('first', a, b): return [(b, ('list', a))]
    return []
def first_bad(lines):
    s = {}
    for i, line in enumerate(lines):
        for a, b in rules(line):
            if not unify(a, b, s): return i
    return None
while is_open():
    wait(); p = take(); bad = first_bad(p.lines)
    if bad is None: allow(p)
    else: stop(p, bad)
