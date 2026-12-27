# Right about the boats. Gives the workers the first quiet time of the day.
while is_open():
    wait()
    sheet = take()
    events = []
    for leaves, lands in sheet.crossings:
        events.append((leaves, 1))
        events.append((lands, -1))
    events.sort()
    out = most = start = end = 0
    empty_since = None
    for second, change in events:
        if out == 0 and empty_since is not None and end == start:
            start, end = empty_since, second
        out += change
        most = max(most, out)
        if out == 0:
            empty_since = second
    open_day(sheet, most, start, end)
