# textbook parts, each with its own pass over the belt
prefix = [0]
best = []
seen = {}
window_start = 0
nxt = []
stack = []
def grow_totals():
    for i in range(len(prefix) - 1, len(BELT)):
        prefix.append(prefix[-1] + BELT[i].weight)
def grow_clean():
    global window_start
    for i in range(len(best), len(BELT)):
        name = BELT[i].label
        if name in seen:
            window_start = max(window_start, seen[name] + 1)
        seen[name] = i
        best.append(i - window_start + 1)
def grow_taller():
    for i in range(len(nxt), len(BELT)):
        nxt.append(0)
        h = BELT[i].height
        while stack and BELT[stack[-1]].height < h:
            j = stack.pop()
            nxt[j] = i - j
        stack.append(i)
def pair(a, limit):
    left, right = 0, len(a) - 1
    top, res = -1, (0, 1)
    while left < right:
        s = a[left] + a[right]
        if s <= limit:
            if s > top:
                top, res = s, (left, right)
            left += 1
        else:
            right -= 1
    return res
def cart(q):
    lo = hi = q.heaviest
    while trial(q, hi) > q.days:
        lo = hi + 1
        hi *= 2
    while lo < hi:
        mid = (lo + hi) // 2
        if trial(q, mid) <= q.days:
            hi = mid
        else:
            lo = mid + 1
    return lo
while is_open():
    wait()
    q = take()
    if q.kind == "total":
        grow_totals()
        answer(q, prefix[q.last + 1] - prefix[q.first])
    elif q.kind == "clean":
        grow_clean()
        answer(q, best[q.crate])
    elif q.kind == "taller":
        grow_taller()
        answer(q, nxt[q.crate])
    elif q.kind == "pair":
        load(q, *pair(q.crates, q.load))
    else:
        answer(q, cart(q))
