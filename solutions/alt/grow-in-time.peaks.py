from math import ceil

# third highest of the five nights, read a little early and a little late
def usual(m):
    if m >= MINUTES:
        return 0
    row = [night[m] for night in HISTORY]
    row.sort()
    return row[3]

tie(12)
while is_open():
    now = minute()
    n = now.number
    need = now.asks + now.waiting
    for m in range(n + 1, n + FILL + 3):
        need = max(need, usual(m))
    fly(ceil(need * 1.2 / EACH))
