# Ropes in a dict, with a fixed number of them, and a loop that is not careful with ticks.
LOG = 13
n = len(ABOVE)
up = {}
depth = {0: 0}
for v in range(n):
    up[v, 0] = ABOVE[v]
    if v:
        depth[v] = depth[ABOVE[v]] + 1
    for k in range(1, LOG):
        up[v, k] = up[up[v, k - 1], k - 1]
size = {v: 1 for v in range(n)}
for v in range(n - 1, 0, -1):
    size[ABOVE[v]] += size[v]
total = {0: sum(depth.values())}
for v in range(1, n):
    total[v] = total[ABOVE[v]] + n - 2 * size[v]

def meet(a, b):
    if depth[a] < depth[b]:
        a, b = b, a
    for k in range(LOG - 1, -1, -1):
        if depth[a] - 2 ** k >= depth[b]:
            a = up[a, k]
    if a == b:
        return a
    for k in range(LOG - 1, -1, -1):
        if up[a, k] != up[b, k]:
            a = up[a, k]
            b = up[b, k]
    return up[a, 0]

def table(a, b, c):
    # Three strings pulled tight: the knot is the deepest of the three meetings.
    return max(meet(a, b), meet(b, c), meet(a, c), key=lambda place: depth[place])

while is_open():
    wait()
    letter = take()
    if letter.ask == 'three':
        answer(letter, table(*letter.friends))
    else:
        answer(letter, total[letter.at])
