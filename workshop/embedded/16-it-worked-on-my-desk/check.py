import re

from lab import build, finish, gcc, link, run, stop

LIMIT, KEEP = 512, 256

# First the run, with every undefined step reported (see ub.c).
objects, warnings = build({'task.c': ('-fsanitize=undefined',), 'sim.c': (), 'ub.c': ()})
ok = run(link(objects))

# Then the stack. gcc writes down what each function needs and whom it calls.
# Loops that gcc makes out of recursion do not count: with another gcc or without -O2 they are gone.
r = gcc('-std=c11', '-O1', '-fno-optimize-sibling-calls', '-fcallgraph-info=su', '-S', 'task.c', '-o', 'stack.s')
if r.returncode:
    stop('gcc could not measure the stack:', r.stderr.strip())
with open('stack.ci', encoding='utf-8') as f:
    graph = f.read()
short = lambda title: title.split(':')[-1]
needs, calls = {}, {}
for title, size, kind in re.findall(r'node: \{ title: "([^"]+)" label: "[^"]*?(\d+) bytes \(([^)]*)\)', graph):
    needs[title] = int(size)
    if 'dynamic' in kind and 'bounded' not in kind:
        print(f'{short(title)} has an array whose size is only known at run time. Nobody can say how much stack it needs.')
        ok = False
for a, b in re.findall(r'edge: \{ sourcename: "([^"]+)" targetname: "([^"]+)"', graph):
    if b in needs:
        calls.setdefault(a, set()).add(b)


def deepest(name, path=()):
    """The most expensive way down from here: bytes and names. None when a function comes back to itself."""
    if name in path:
        return None
    below = [deepest(n, (*path, name)) for n in sorted(calls.get(name, ()))]
    if None in below:
        return None
    size, way = max(below, default=(0, ()))
    return size + needs.get(name, 0), (short(name), *way)


for name in needs:
    if not calls.get(name) and needs[name] <= LIMIT:
        continue
    found = deepest(name)
    if found is None:
        print(f'{short(name)} calls itself. It needs {needs[name]} bytes of stack each time, so a chain of 1,000 needs {needs[name] * 1000:,}. The pump has 1,024.')
        ok = False
    elif found[0] > LIMIT:
        print(f'{" -> ".join(found[1])} needs {found[0]:,} bytes of stack. The pump has 1,024, and {LIMIT} of them are for this file.')
        ok = False
# What stays in memory for ever: variables outside of functions, and static ones inside. They have a line of their own in the assembly.
with open('stack.s', encoding='utf-8') as f:
    kept = sum(map(int, re.findall(r'^\s*\.(?:l?comm\s+[^,\s]+,|space\s+|zero\s+)\s*(\d+)', f.read(), flags=re.M)))
if kept > KEEP:
    print(f'The variables that task.c keeps for ever need {kept:,} bytes, and {KEEP} are allowed. A static array is not on the stack, but it takes the same small memory, and one day a report is longer than the array.')
    ok = False
if ok and not warnings:
    print('No luck needed any more. The pumps have been running for a week, also while somebody was looking.')
finish(ok, warnings)
