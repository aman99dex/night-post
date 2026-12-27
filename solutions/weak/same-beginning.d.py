# Throw away the note that has gone unused the longest, marking pages in reading order
kept = {}
order = {}
while is_open():
    wait()
    letter = take()
    note = 0
    path = []
    for page in letter.pages:
        after = kept.get((note, page))
        if after is None:
            break
        note = after
        path.append(note)
        order[note] = order.pop(note)
    fresh = len(letter.pages) - len(path)
    room = free()
    while room < fresh:
        old = next(iter(order))
        del kept[order.pop(old)]
        drop(old)
        room += 1
    i = len(path)
    for n in read(letter, note):
        key = (note, letter.pages[i])
        kept[key] = n
        order[n] = key
        note = n
        i += 1
