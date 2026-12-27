# Keeps the waiting crates in a heap, shortest on top.
from heapq import heappush, heappop
row = []
while is_open():
    wait()
    crate = take()
    while row and row[0][0] < crate.height:
        other = heappop(row)[2]
        chalk(other, crate.id - other.id)
    heappush(row, (crate.height, crate.id, crate))
