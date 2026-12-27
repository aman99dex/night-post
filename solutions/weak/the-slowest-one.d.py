# Everything on the plan, and every number is kept and sorted when Piet asks.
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
    times = []
    planned = clock()
    while testing(wire):
        watch(planned)
        ping(wire)
        times.append(clock() - planned)
        planned += GAP
        q = asked()
        if q:
            tell(q, sorted(times)[int(len(times) * q.share)])
