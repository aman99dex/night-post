from collections import Counter
seen = Counter()
sheets = {}
plates = {}
FN = {'add': lambda a, b: a + b, 'sub': lambda a, b: a - b, 'mul': lambda a, b: a * b}
def fold(steps):
    known = {}
    out = []
    def val(a): return known.get(a, a) if isinstance(a, str) else a

    for s in steps:
        k = s[0]
        if k == 'set':
            a = val(s[2]); 
            drop(known, s[1])
            known[s[1]] = a
            out.append(('set', s[1], a))
        elif k in FN:
            a, b = val(s[2]), val(s[3])
            drop(known, s[1])
            if isinstance(a, int) and isinstance(b, int):
                r = FN[k](a, b); known[s[1]] = r; out.append(('set', s[1], r))
            else: out.append((k, s[1], a, b))
        elif k in ('get', 'peek', 'ring'):
            drop(known, s[1]); out.append(s)
        elif k == 'say': out.append(('say', val(s[1])))
        elif k == 'sayif':
            c, a = val(s[1]), val(s[2])
            if isinstance(c, int):
                if c != 0: out.append(('say', a))
            else: out.append(('sayif', c, a))
    live = set(); keep = []
    for s in reversed(out):
        k = s[0]
        if k in ('say', 'sayif', 'ring'): need = True
        else: need = s[1] in live
        if not need: continue
        if k in ('say', 'sayif'): live.update(x for x in s[1:] if isinstance(x, str))
        else:
            live.discard(s[1])
            if k in FN or k == 'set': live.update(x for x in s[2:] if isinstance(x, str))
        keep.append(s)
    keep.reverse()
    return keep
def drop(known, name):
    known.pop(name, None)
    for k in [k for k in known if known[k] == name]: del known[k]
def choose(job):
    if job.name not in sheets: sheets[job.name] = fold(job.steps)
    key = (job.name, job.shape)
    seen[key] += 1
    if key in plates: return plates[key]
    s = sheets[job.name]
    if seen[key] < 8: return s
    s = [('peek', x[1], place(job.shape, x[2])) if x[0] == 'get' else x for x in s]
    plates[key] = cut_plate(s)
    return plates[key]
