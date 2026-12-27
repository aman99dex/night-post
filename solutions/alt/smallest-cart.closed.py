# learns the scale: remembers trials in a dict
while is_open():
    wait()
    q = take()
    known = {}
    def fits(s):
        if s not in known:
            known[s] = trial(q, s) <= q.days
        return known[s]
    hi = q.heaviest
    while not fits(hi):
        hi *= 2
    lo = q.heaviest
    ans = hi
    while lo <= hi:
        mid = (lo + hi) // 2
        if fits(mid):
            ans = mid
            hi = mid - 1
        else:
            lo = mid + 1
    answer(q, ans)
