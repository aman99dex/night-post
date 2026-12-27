# Cuts the stair into long straight pieces and jumps from piece to piece.
n = len(ABOVE)
size = [1] * n
for v in range(n - 1, 0, -1):
    size[ABOVE[v]] += size[v]
heavy = [None] * n
for v in range(1, n):
    p = ABOVE[v]
    if heavy[p] is None or size[v] > size[heavy[p]]:
        heavy[p] = v
head = list(range(n))
depth = [0] * n
total = [0] * n
for v in range(1, n):
    p = ABOVE[v]
    depth[v] = depth[p] + 1
    if heavy[p] == v:
        head[v] = head[p]
total[0] = sum(depth)
for v in range(1, n):
    total[v] = total[ABOVE[v]] + n - 2 * size[v]

def meet(a, b):
    while head[a] != head[b]:
        if depth[head[a]] >= depth[head[b]]:
            a = ABOVE[head[a]]
        else:
            b = ABOVE[head[b]]
    return a if depth[a] < depth[b] else b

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
