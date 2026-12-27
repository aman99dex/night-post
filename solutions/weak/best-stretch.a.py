# Keeps the stretch in a list and cuts it at the repeat.
stretch = []
while is_open():
    wait()
    crate = take()
    if crate.label in stretch:
        stretch = stretch[stretch.index(crate.label) + 1:]
    stretch.append(crate.label)
    stamp(crate, len(stretch))
