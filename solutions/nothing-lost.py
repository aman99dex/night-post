HIDE = 12000       # longer than the longest report takes
free = []
guilt = {}         # report id -> times it failed while others went well
parked = []
row = 0            # failures in a row, whatever the report
probe = 0          # when the chart room looks shut: next try

while is_open():
    note = listen()
    report = note.report
    if note.crew is not None:
        free.append(note.crew)
    if note.kind == 'done':
        row = 0
        strike_off(report)
    elif note.kind == 'failed':
        row += 1
        if row > 5:
            # everything fails, so it is not the fault of this report
            guilt[report.id] -= 1
            probe = clock() + 1500
        hide(report, 1500 if row <= 5 else 10000)   # let others be the next test
    elif note.kind == 'repaired':
        for old in parked[:]:
            if old.sort == note.sort:
                parked.remove(old)
                guilt[old.id] = 0
                put_back(old)

    while free and (row <= 5 or clock() >= probe):
        report = receive(HIDE)
        if report is None:
            break
        guilt[report.id] = guilt.get(report.id, 0) + 1
        if guilt[report.id] > 3:
            park(report)
            parked.append(report)
            continue
        work(free.pop(), report)
        if row > 5:
            probe = clock() + 1500
