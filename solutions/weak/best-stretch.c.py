# Jumps to the last copy, even when that is before the start.
last = {}
start = 0
i = 0
while is_open():
    wait()
    crate = take()
    if crate.label in last:
        start = last[crate.label] + 1
    last[crate.label] = i
    stamp(crate, i - start + 1)
    i += 1
