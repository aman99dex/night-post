# Good boxes, a quiet desk, no naps. The clock starts when the ping starts.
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

def quietest():
    best, least = 0, None
    for desk in range(DESKS):
        sit(desk)
        gap = watch(clock() + 200000)
        if least is None or gap < least:
            best, least = desk, gap
    return best

sit(quietest())
for wire in range(WIRES):
    boxes = [0] * 500
    total = 0
    planned = clock()
    while testing(wire):
        watch(planned)
        start = clock()
        ping(wire)
        boxes[box(clock() - start)] += 1
        total += 1
        planned += GAP
        q = asked()
        if q:
            tell(q, percentile(boxes, total, q.share))
