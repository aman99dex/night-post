# Hidden for ever, so nobody does it twice. Wait longer after every failure. Six tries, then the box.
idle = []
box = []
while is_open():
    note = listen()
    if note.crew is not None:
        idle.append(note.crew)
    if note.kind == 'done':
        strike_off(note.report)
    if note.kind == 'failed':
        hide(note.report, 1000 * 2 ** note.report.tries)
    if note.kind == 'repaired':
        again = [x for x in box if x.sort == note.sort]
        box = [x for x in box if x.sort != note.sort]
        for x in again:
            put_back(x)
    while idle:
        report = receive(1000000)
        if report is None:
            break
        if report.tries > 6:
            park(report)
            box.append(report)
        else:
            work(idle.pop(), report)
