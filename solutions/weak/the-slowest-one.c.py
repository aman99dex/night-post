# Everything on the plan, at the first desk.
import math

# Twenty boxes for each doubling: few boxes, and never more than 4 percent wrong.
def box(ns):
    return int(math.log2(ns) * 20)

def middle(i):
    return 2 ** ((i + 0.5) / 20)

def percentile(boxes, total, share):
    left = total * share
    for i, n in enumerate(boxes):
        left -= n
        if left < 0:
            return middle(i)
    return middle(len(boxes) - 1)

for wire in range(WIRES):
    boxes = [0] * 500
    total = 0
    planned = clock()
    while testing(wire):
        watch(planned)
        ping(wire)
        boxes[box(clock() - planned)] += 1
        total += 1
        planned += GAP
        q = asked()
        if q:
            tell(q, percentile(boxes, total, q.share))
