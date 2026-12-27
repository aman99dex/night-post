# sets of what is missing instead of counts, reads the notes while the first crews are already out
missing = {}
wanted_by = {}
ready = []
free = crews()
passed = set()
def opened(b):
    if b in passed:
        return
    passed.add(b)
    for o in wanted_by.pop(b, []):
        missing[o].discard(b)
        if not missing[o]:
            del missing[o]
            ready.append(o)
def send_out():
    global free
    while ready and free > 0:
        build(ready.pop())
        free -= 1
for b in range(BRIDGES):
    todo = set(needs(b))
    if not todo:
        ready.append(b)
        send_out()
        continue
    missing[b] = todo
    for n in todo:
        wanted_by.setdefault(n, []).append(b)
while is_open():
    send_out()
    b = next_done()
    if b is not None:
        free += 1
    else:
        path = [next(iter(missing))]
        while path[-1] not in path[:-1]:
            path.append(next(iter(missing[path[-1]])))
        b = path[-1]
        ferry(b)
    opened(b)
