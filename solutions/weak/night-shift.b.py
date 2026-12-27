# Gives a page out again if it is not finished after the longest time a page can take.
pile = []
idle = []
given = {}
done = set()
while is_open():
    note = listen()
    if note.kind == "job":
        pile.append(note.job)
    if note.kind == "free":
        idle.append(note.clerk)
    if note.kind == "done":
        done.add(note.job)
        given.pop(note.job, None)
    while given:
        page = next(iter(given))
        if now() - given[page] < 172800:
            break
        del given[page]
        pile.append(page)
    while pile and idle:
        page = pile.pop(0)
        if page in done:
            continue
        give(idle.pop(), page)
        given[page] = now()
