# The right walk, but at the same second it counts the leaving boat first.
while is_open():
    wait()
    sheet = take()
    events = []
    for leaves, lands in sheet.crossings:
        events.append((leaves, 0))
        events.append((lands, 1))
    events.sort()
    out = most = start = end = 0
    empty_since = None
    for second, landed in events:
        if out == 0 and empty_since is not None and second - empty_since > end - start:
            start, end = empty_since, second
        out += -1 if landed else 1
        most = max(most, out)
        if out == 0:
            empty_since = second
    open_day(sheet, most, start, end)
