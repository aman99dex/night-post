# Sorts by the time of leaving. Quiet time is measured from the boat just before.
from heapq import heappush, heappop
while is_open():
    wait()
    sheet = take()
    out = []
    boats = start = end = 0
    before = None
    for leaves, lands in sorted(sheet.crossings):
        if before is not None and leaves - before > end - start:
            start, end = before, leaves
        before = lands
        while out and out[0] <= leaves:
            heappop(out)
        heappush(out, lands)
        boats = max(boats, len(out))
    open_day(sheet, boats, start, end)
