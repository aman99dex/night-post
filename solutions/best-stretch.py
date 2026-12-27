last = {}
start = 0
i = 0
while is_open():
    wait()
    crate = take()
    seen = last.get(crate.label, -1)
    if seen >= start:
        start = seen + 1
    last[crate.label] = i
    stamp(crate, i - start + 1)
    i += 1
