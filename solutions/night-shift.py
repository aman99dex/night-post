from collections import deque
PATIENCE = 4 * BELL
pile = deque()
idle = []
heard = {}      # page -> last bell, the quietest page first
done = set()

while is_open():
    note = listen()
    if note.kind == "job":
        pile.append(note.job)
    elif note.kind == "free":
        idle.append(note.clerk)
    elif note.kind == "ring":
        if note.job in heard:
            del heard[note.job]
            heard[note.job] = now()
    elif note.kind == "done":
        done.add(note.job)
        heard.pop(note.job, None)
    while heard:
        page = next(iter(heard))
        if now() - heard[page] < PATIENCE:
            break
        del heard[page]
        pile.appendleft(page)
    while pile and idle:
        page = pile.popleft()
        if page in done:
            continue
        give(idle.pop(), page)
        heard[page] = now()
