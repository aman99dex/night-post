# three tries, then the box, and that is that
free = []
while is_open():
    note = listen()
    if note.kind == 'done':
        strike_off(note.report)
    if note.crew is not None:
        free.append(note.crew)
    while free:
        report = receive(12000)
        if report is None:
            break
        if report.tries > 3:
            park(report)
        else:
            work(free.pop(), report)
