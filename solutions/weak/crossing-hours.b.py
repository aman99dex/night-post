# Walks through the day, second by second.
while is_open():
    wait()
    sheet = take()
    change = [0] * 86401
    first = 86400
    last = 0
    for leaves, lands in sheet.crossings:
        change[leaves] += 1
        change[lands] -= 1
        first = min(first, leaves)
        last = max(last, lands)
    out = most = start = end = 0
    since = first
    for second in range(first, last + 1):
        now = out + change[second]
        if out == 0 and now > 0 and second - since > end - start:
            start, end = since, second
        if now == 0 and out > 0:
            since = second
        out = now
        most = max(most, out)
    open_day(sheet, most, start, end)
