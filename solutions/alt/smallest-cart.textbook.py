# textbook LC1011, unknown upper end = a huge one
while is_open():
    wait()
    q = take()
    lo, hi = q.heaviest, 10 ** 9
    while lo < hi:
        mid = (lo + hi) // 2
        if trial(q, mid) <= q.days:
            hi = mid
        else:
            lo = mid + 1
    answer(q, lo)
