# struck off as soon as a crew has it: no report can block the line
free = []
while is_open():
    note = listen()
    if note.crew is not None:
        free.append(note.crew)
    while free:
        report = receive(12000)
        if report is None:
            break
        work(free.pop(), report)
        strike_off(report)
