while is_open():
    wait()
    sheet = take()
    events = []
    for leaves, lands in sheet.crossings:
        events.append((leaves, 1))
        events.append((lands, -1))
    events.sort()  # at the same second, -1 comes before 1: landing first
    out = most = 0
    start = end = 0
    empty_since = None
    for second, change in events:
        if out == 0 and empty_since is not None and second - empty_since > end - start:
            start, end = empty_since, second
        out += change
        most = max(most, out)
        if out == 0:
            empty_since = second
    open_day(sheet, most, start, end)
