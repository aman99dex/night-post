# On the plan, with a list that is kept in order all the time.
import bisect, math
def quiet():
    best = None
    for d in range(DESKS):
        sit(d); w = watch(clock() + 60000)
        if best is None or w < best[0]: best = (w, d)
    sit(best[1])
quiet()
for wire in range(WIRES):
    t = []
    testing(wire)
    due = clock()
    while testing(wire):
        ping(wire)
        bisect.insort(t, clock() - due)
        due += GAP
        q = asked()
        if q: tell(q, t[min(len(t) - 1, math.ceil(len(t) * q.share) - 1)])
        watch(due)
