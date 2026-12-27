from heapq import heappush, heappushpop
lower = []  # the lower half, turned negative so the highest tent is on top
upper = []  # the upper half, the lowest tent on top
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        if len(lower) == len(upper):
            heappush(lower, -heappushpop(upper, tent))
        else:
            heappush(upper, -heappushpop(lower, -tent))
    answer(group, -lower[0])
