kept = {}    # (note before, page) -> the note after that page
order = {}   # note -> its key in kept. The first one is the least useful

def touch(path):
    # Last page first, so a beginning is always newer than the pages that lean on it
    for note in reversed(path):
        order[note] = order.pop(note)

while is_open():
    wait()
    letter = take()

    # Follow the notes as far as they go
    note = 0
    path = []
    for page in letter.pages:
        if (note, page) not in kept:
            break
        note = kept[(note, page)]
        path.append(note)
    touch(path)

    # Make room for the pages that are new
    fresh = letter.pages[len(path):]
    room = free()
    while room < len(fresh):
        old = next(iter(order))
        del kept[order.pop(old)]
        drop(old)
        room += 1

    # Read only the rest, and remember it
    for page, new in zip(fresh, read(letter, note)):
        kept[(note, page)] = new
        order[new] = (note, page)
        note = new
        path.append(new)
    touch(path)
