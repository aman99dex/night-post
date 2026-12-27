# HNSW search from memory: greedy on upper walls, beam (ef) on wall 0
from heapq import heappush, heappop
EF = 30
def search(q):
    best = TOP; bd = apart(q, TOP)
    for wall in range(WALLS - 1, 0, -1):
        moved = True
        while moved:
            moved = False
            for c in near(best, wall):
                d = apart(q, c)
                if d < bd:
                    best, bd, moved = c, d, True
    seen = {best}
    n = 0
    cand = [(bd, 0, best)]
    res = [(-bd, 0, best)]
    while cand:
        d, _, c = heappop(cand)
        if d > -res[0][0] and len(res) >= EF: break
        for x in near(c, 0):
            if x in seen: continue
            seen.add(x)
            dx = apart(q, x)
            if len(res) < EF or dx < -res[0][0]:
                n += 1
                heappush(cand, (dx, n, x))
                heappush(res, (-dx, n, x))
                if len(res) > EF: heappop(res)
    return [x for _, _, x in sorted(res, reverse=True)[:5]]
while is_open():
    wait()
    t = take()
    answer(t, search(t))
