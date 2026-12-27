# Starts again from nothing at every repeat.
seen = set()
while is_open():
    wait()
    crate = take()
    if crate.label in seen:
        seen = set()
    seen.add(crate.label)
    stamp(crate, len(seen))
