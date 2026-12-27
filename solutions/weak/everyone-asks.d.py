# Never more than 20 runners on the bridge. Everyone else waits in a line.
copies = {}
line = []
out = 0
while is_open():
    note = listen()
    if note.kind == "back":
        copies[note.ask.page] = note.copy
        out -= 1
    else:
        line.append(note.ask)
    still = []
    for ask in line:
        copy = copies.get(ask.page)
        if copy and copy.good_until > now():
            answer(ask, copy)
        elif out < 20:
            out += 1
            send_runner(ask)
            still.append(ask)
        else:
            still.append(ask)
    line = still
