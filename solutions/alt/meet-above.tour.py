# Walks around the whole stair once. The highest landing between two visits is where they meet.
n = len(ABOVE)
kids = [[] for _ in range(n)]
depth = [0] * n
for v in range(1, n):
    kids[ABOVE[v]].append(v)
    depth[v] = depth[ABOVE[v]] + 1
tour, first = [], {}
stack = [(0, 0)]
while stack:
    v, i = stack.pop()
    if v not in first:
        first[v] = len(tour)
    tour.append((depth[v], v))
    if i < len(kids[v]):
        stack.append((v, i + 1))
        stack.append((kids[v][i], 0))
sparse = [tour]
k = 1
while 2 * k <= len(tour):
    prev = sparse[-1]
    sparse.append([min(prev[i], prev[i + k]) for i in range(len(tour) - 2 * k + 1)])
    k *= 2
size = [1] * n
for v in range(n - 1, 0, -1):
    size[ABOVE[v]] += size[v]
total = [0] * n
total[0] = sum(depth)
for v in range(1, n):
    total[v] = total[ABOVE[v]] - size[v] + (n - size[v])

def meet(a, b):
    lo, hi = sorted((first[a], first[b]))
    k = (hi - lo + 1).bit_length() - 1
    return min(sparse[k][lo], sparse[k][hi - 2 ** k + 1])[1]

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
