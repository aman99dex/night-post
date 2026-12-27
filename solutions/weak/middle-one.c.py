# Keeps only the 201 tents nearest to the middle.
from bisect import insort
near = []
below = 0
above = 0
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        if near and tent < near[0] and below:
            below += 1
        elif near and tent > near[-1] and above:
            above += 1
        else:
            insort(near, tent)
            if len(near) > 201:
                if below < above:
                    near.pop(0)
                    below += 1
                else:
                    near.pop()
                    above += 1
    middle = (below + len(near) + above - 1) // 2 - below
    answer(group, near[max(0, min(len(near) - 1, middle))])
