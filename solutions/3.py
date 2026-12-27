def push(h, x):
    h.append(x)
    i = len(h) - 1
    while i > 0:
        up = (i - 1) // 2
        p = h[up]
        if p <= x:
            break
        h[i] = p
        i = up
    h[i] = x
def pop(h):
    top = h[0]
    x = h.pop()
    n = len(h)
    if n == 0:
        return top
    i = 0
    while 2 * i + 1 < n:
        c = 2 * i + 1
        q = h[c]
        if c + 1 < n:
            r = h[c + 1]
            if r < q:
                c, q = c + 1, r
        if x <= q:
            break
        h[i] = q
        i = c
    h[i] = x
    return top
heap = []
while is_open():
    if not heap:
        wait()
    for _ in range(waiting()):
        l = take()
        push(heap, (l.due, l.id, l))
    send(pop(heap)[2])
