# other common form: lo fails, hi works, closed interval with ans
while is_open():
    wait()
    q = take()
    if trial(q, q.heaviest) <= q.days:
        answer(q, q.heaviest)
        continue
    bad, step = q.heaviest, 1
    while trial(q, bad + step) > q.days:
        bad += step
        step *= 2
    good = bad + step
    while good - bad > 1:
        mid = (good + bad) // 2
        if trial(q, mid) > q.days:
            bad = mid
        else:
            good = mid
    answer(q, good)
