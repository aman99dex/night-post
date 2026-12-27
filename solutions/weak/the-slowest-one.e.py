# On the plan. Average and spread are enough for a bell curve.
def quietest():
    best, least = 0, None
    for desk in range(DESKS):
        sit(desk)
        gap = watch(clock() + 200000)
        if least is None or gap < least:
            best, least = desk, gap
    return best

sit(quietest())
STEPS = {0.5: 0, 0.9: 1.28, 0.99: 2.33, 0.999: 3.09}
for wire in range(WIRES):
    n = total = squares = 0
    planned = clock()
    while testing(wire):
        watch(planned)
        ping(wire)
        took = clock() - planned
        n += 1
        total += took
        squares += took * took
        planned += GAP
        q = asked()
        if q:
            mean = total / n
            tell(q, mean + STEPS[q.share] * max(0, squares / n - mean * mean) ** 0.5)
