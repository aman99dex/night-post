# Listens to the bells, but gives up after one missed ring.
pile = []
idle = []
heard = {}
done = set()
while is_open():
    note = listen()
    if note.kind == "job":
        pile.append(note.job)
    if note.kind == "free":
        idle.append(note.clerk)
    if note.kind == "ring" and note.job in heard:
        del heard[note.job]
        heard[note.job] = now()
    if note.kind == "done":
        done.add(note.job)
        heard.pop(note.job, None)
    while heard:
        page = next(iter(heard))
        if now() - heard[page] < BELL:
            break
        del heard[page]
        pile.append(page)
    while pile and idle:
        page = pile.pop(0)
        if page in done:
            continue
        give(idle.pop(), page)
        heard[page] = now()
