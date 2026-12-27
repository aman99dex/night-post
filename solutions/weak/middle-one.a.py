# Keeps one sorted row and puts each tent in its place.
from bisect import insort
row = []
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        insort(row, tent)
    answer(group, row[len(row) // 2])
