# When the shelf is full, clear it and begin again
kept = {}
while is_open():
    wait()
    letter = take()
    note = 0
    known = 0
    for page in letter.pages:
        after = kept.get((note, page))
        if after is None:
            break
        note = after
        known += 1
    if free() < len(letter.pages) - known:
        for n in kept.values():
            drop(n)
        kept = {}
        note = 0
        known = 0
    for n in read(letter, note):
        kept[(note, letter.pages[known])] = n
        note = n
        known += 1
