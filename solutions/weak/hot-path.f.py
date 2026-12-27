# Counts by name, and cuts a plate for each new shape of a busy name.
from collections import Counter

OPS = {'add': lambda a, b: a + b, 'sub': lambda a, b: a - b, 'mul': lambda a, b: a * b}
runs = Counter()
plates = {}

def known_first(steps, shape):
    """Forwards: work out everything that does not depend on the box."""
    known = {}
    out = []
    for step in steps:
        kind, x, *rest = step
        if kind in ('say', 'sayif'):
            args = [known.get(a, a) for a in step[1:]]
            if kind == 'sayif' and isinstance(args[0], int):
                if args[0] != 0:
                    out.append(('say', args[1]))
            else:
                out.append((kind, *args))
        elif kind == 'get':
            known.pop(x, None)
            out.append(('peek', x, place(shape, rest[0])))
        elif kind == 'ring':
            known.pop(x, None)
            out.append(step)
        else:
            args = [known.get(a, a) for a in rest]
            if all(isinstance(a, int) for a in args):
                known[x] = args[0] if kind == 'set' else OPS[kind](*args)
            else:
                known.pop(x, None)
                out.append((kind, x, *args))
    return out

def without_waste(steps):
    """Backwards: keep a step only if somebody needs its result later."""
    needed = set()
    out = []
    for step in reversed(steps):
        kind, x, *rest = step
        if kind in ('say', 'sayif'):
            needed.update(step[1:])
        elif kind == 'ring':
            needed.discard(x)
        elif x in needed:
            needed.discard(x)
            if kind != 'peek':
                needed.update(rest)
        else:
            continue
        out.append(step)
    return out[::-1]

def choose(job):
    key = (job.name, job.shape)
    if key in plates:
        return plates[key]
    runs[job.name] += 1
    if runs[job.name] < 6:
        return job.steps
    plates[key] = cut_plate(without_waste(known_first(job.steps, job.shape)))
    return plates[key]
