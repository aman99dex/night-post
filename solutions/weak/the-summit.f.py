# Everything right, except that every length of the repeat is tried one after another.
from collections import deque
from heapq import heappush, heappop
from bisect import bisect_left, bisect_right, insort

def width(a):
    w = a[0]
    q = deque()
    t = 0
    for i, x in enumerate(a[1:]):
        while q and q[-1][1] <= x:
            q.pop()
        q.append((i, x))
        if q[0][0] <= i - w:
            q.popleft()
        if i >= w - 1:
            t += q[0][1]
    return t

def period(p):
    fail = [0]
    k = 0
    for i in range(1, len(p)):
        while k and p[i] != p[k]:
            k = fail[k - 1]
        if p[i] == p[k]:
            k += 1
        fail.append(k)
    return len(p) - fail[-1]

def robber(a):
    x = y = 0
    for v in a:
        x, y = y, max(y, x + v)
    return y

def middles(a):
    lo, hi, t = [], [], 0
    for p in a:
        if lo and p > -lo[0]:
            heappush(hi, p)
        else:
            heappush(lo, -p)
        if len(lo) > len(hi) + 1:
            heappush(hi, -heappop(lo))
        elif len(hi) > len(lo):
            heappush(lo, -heappop(hi))
        t += -lo[0]
    return t

def coins(a):
    price = a[0]
    cs = tuple(sorted(a[1:]))
    best = [0]
    for v in range(1, price + 1):
        m = 10 ** 9
        for c in cs:
            if c <= v:
                m = min(m, best[v - c] + 1)
        best.append(m)
    return best[price]

def wrong(a):
    order = sorted(set(a))
    rank = {v: i + 1 for i, v in enumerate(order)}
    n = len(order)
    tree = [0] * (n + 1)
    t = 0
    for seen, x in enumerate(a):
        i = rank[x]
        t += seen
        while i:
            t -= tree[i]
            i &= i - 1
        i = rank[x]
        while i <= n:
            tree[i] += 1
            i += i & -i
    return t

def rope(a):
    ev = []
    for i in range(0, len(a) - 1, 2):
        ev.append((a[i], 1))
        ev.append((a[i + 1], -1))
    ev.sort()
    n = b = 0
    for t, d in ev:
        n += d
        b = max(b, n)
    return b

def period(p):
    for k in range(1, len(p)):
        for i in range(k, len(p)):
            if p[i] != p[i - k]:
                break
        else:
            return k
    return len(p)

def fits(f, ex):
    for nums, want in ex:
        try:
            if f(nums) != want:
                return False
        except Exception:
            return False
    return True

while is_open():
    wait()
    l = take()
    fs = [f for f in (rope, period, robber, middles, wrong, width, coins) if fits(f, l.examples)]
    if len(fs) != 1:
        print(l.says, l.examples, [f.__name__ for f in fs])
    answer(l, fs[0](l.numbers))
