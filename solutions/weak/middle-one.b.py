# Two halves, but nobody checks that they stay equally big.
from heapq import heappush
lower = []
upper = []
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        if not lower or tent <= -lower[0]:
            heappush(lower, -tent)
        else:
            heappush(upper, tent)
    answer(group, -lower[0])
