# Short sorted lists side by side, as in the sortedcontainers library.
from bisect import insort
rows = [[]]
size = 0
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        k = 0
        while k + 1 < len(rows) and rows[k + 1][0] <= tent:
            k += 1
        insort(rows[k], tent)
        size += 1
        if len(rows[k]) > 1000:
            rows.insert(k + 1, rows[k][500:])
            del rows[k][500:]
    left = size // 2
    for row in rows:
        if left < len(row):
            break
        left -= len(row)
    answer(group, row[left])
