# Starts and ends sorted apart, two pointers.
while is_open():
    wait()
    sheet = take()
    starts = sorted(a for a, b in sheet.crossings)
    ends = sorted(b for a, b in sheet.crossings)
    n = len(starts)
    out = most = j = 0
    lo = hi = 0
    for i in range(n):
        while ends[j] <= starts[i]:
            j += 1
            out -= 1
        if out == 0 and i and starts[i] - ends[i - 1] > hi - lo:
            lo, hi = ends[i - 1], starts[i]
        out += 1
        most = max(most, out)
    open_day(sheet, most, lo, hi)
