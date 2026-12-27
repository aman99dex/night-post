# Works everything out at the desk, and asks the machine only for the water.
# Never writes a loop for the machine.
class Break(Exception): pass
def play(program, order):
    names = {}; out = []; rings = 0
    def ev(v):
        nonlocal rings
        if isinstance(v, int): return v
        if isinstance(v, str): return names[v]
        k = v[0]
        if k == 'gauge':
            n = run(order, out + [('gauge',)]); out.clear(); return n
        if k == 'ring':
            n = ev(v[1]); rings += n; out.append(('push', n)); out.append(('ring',)); out.append(('drop',)); return rings
        if k == 'not': return int(not ev(v[1]))
        if k == 'and': return int(bool(ev(v[1]) and ev(v[2])))
        if k == 'or': return int(bool(ev(v[1]) or ev(v[2])))
        a, b = ev(v[1]), ev(v[2])
        if k == '+': return a + b
        if k == '-': return a - b
        if k == '*': return a * b
        if k == '//': return a // b
        if k == '<': return int(a < b)
        return int(a == b)
    def do(lines):
        for l in lines:
            k = l[0]
            if k == 'let': names[l[1]] = ev(l[2])
            elif k == 'say': out.append(('push', ev(l[1]))); out.append(('say',))
            elif k == 'do': ev(l[1])
            elif k == 'if': do(l[2] if ev(l[1]) else l[3])
            elif k == 'while':
                try:
                    while ev(l[1]): do(l[2])
                except Break: pass
            else: raise Break
    do(program)
    return out
while is_open():
    wait(); o = take(); run(o, play(o.program, o)); finish(o)
