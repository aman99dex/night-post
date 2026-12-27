# Only one runner on the bridge at a time, for the whole office.
copies = {}
line = []
busy = False
left = 0
while is_open():
    note = listen()
    if note.kind == "back":
        copies[note.ask.page] = note.copy
        busy = False
    else:
        line.append(note.ask)
    if busy and now() - left > 120000:
        busy = False
    while line and not busy:
        ask = line[0]
        copy = copies.get(ask.page)
        if copy and copy.good_until > now():
            answer(ask, copy)
            line.pop(0)
        else:
            busy = True
            left = now()
            send_runner(ask)
