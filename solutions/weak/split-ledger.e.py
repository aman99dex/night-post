# Two shelves for every name, so nobody is ever too famous.
n = 0
while is_open():
    wait()
    l = take()
    h = stamp(l.name)
    n += 1
    if l.kind == 'write': write(l, (h + n % 2) % SHELVES)
    else: read(l, [h % SHELVES, (h + 1) % SHELVES])
