# three tries and the box, emptied when something is repaired. Fails on the day the chart room is shut
free = []
box = []
while is_open():
    note = listen()
    if note.kind == 'done':
        strike_off(note.report)
    if note.kind == 'failed':
        hide(note.report, 0)
    if note.crew is not None:
        free.append(note.crew)
    if note.kind == 'repaired':
        for old in box:
            if old.sort == note.sort:
                put_back(old)
        box = [old for old in box if old.sort != note.sort]
    while free:
        report = receive(12000)
        if report is None:
            break
        if report.tries > 3:
            park(report)
            box.append(report)
        else:
            work(free.pop(), report)
