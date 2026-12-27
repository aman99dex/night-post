# functional: returns lists with relative jumps, then makes them absolute at the end
OP = {'+': 'add', '-': 'sub', '*': 'mul', '//': 'div', '<': 'less', '==': 'same'}
def val(v):
    if isinstance(v, int): return [('push', v)]
    if isinstance(v, str): return [('load', v)]
    k = v[0]
    if k == 'gauge': return [v]
    if k in ('not', 'ring'): return val(v[1]) + [(k,)]
    if k in ('and', 'or'):
        r = val(v[2]) + [('not',), ('not',)]
        if k == 'and': return val(v[1]) + [('jump_if_not', len(r) + 2)] + r + [('jump', 2), ('push', 0)]
        return val(v[1]) + [('jump_if_not', 3), ('push', 1), ('jump', len(r) + 1)] + r
    return val(v[1]) + val(v[2]) + [(OP[k],)]
def block(ls):
    r = []
    for l in ls: r += stmt(l)
    return r
def stmt(l):
    k = l[0]
    if k == 'let': return val(l[2]) + [('save', l[1])]
    if k == 'say': return val(l[1]) + [('say',)]
    if k == 'do': return val(l[1]) + [('drop',)]
    if k == 'break': return [('break',)]
    if k == 'if':
        a, b = block(l[2]), block(l[3])
        return val(l[1]) + [('jump_if_not', len(a) + 2)] + a + [('jump', len(b) + 1)] + b
    t, b = val(l[1]), block(l[2])
    n = len(t) + 1 + len(b)
    r = t + [('jump_if_not', len(b) + 2)] + b + [('jump', -n)]
    return [('jump', len(r) - i) if s[0] == 'break' else s for i, s in enumerate(r)]
while is_open():
    wait(); o = take()
    c = [(s[0], s[1] + i) if s[0][:4] == 'jump' else s for i, s in enumerate(block(o.program))]
    run(o, c); finish(o)
