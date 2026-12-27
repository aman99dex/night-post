# three tries, the box, and back again at once
free = []
box = []
while is_open():
    note = listen()
    if note.kind == 'done':
        strike_off(note.report)
    if note.crew is not None:
        free.append(note.crew)
    if note.kind == 'clock':
        while box:
            put_back(box.pop())
    while free:
        report = receive(12000)
        if report is None:
            break
        if report.tries > 3:
            park(report)
            box.append(report)
        else:
            work(free.pop(), report)
