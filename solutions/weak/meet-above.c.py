# Fast ropes, but walks the whole stair again for every feast.
n = len(ABOVE)
depth = [0] * n
for place in range(1, n):
    depth[place] = depth[ABOVE[place]] + 1

jump = [ABOVE]
while 2 ** len(jump) <= max(depth):
    last = jump[-1]
    jump.append([last[last[place]] for place in range(n)])

below = [1] * n
for place in range(n - 1, 0, -1):
    below[ABOVE[place]] += below[place]
total = [sum(depth)] * n
for place in range(1, n):
    total[place] = total[ABOVE[place]] + n - 2 * below[place]

def meet(a, b):
    if depth[a] < depth[b]:
        a, b = b, a
    extra = depth[a] - depth[b]
    for k in range(len(jump)):
        if extra >> k & 1:
            a = jump[k][a]
    if a == b:
        return a
    for rope in reversed(jump):
        if rope[a] != rope[b]:
            a, b = rope[a], rope[b]
    return ABOVE[a]

def steps(a, b):
    return depth[a] + depth[b] - 2 * depth[meet(a, b)]

def table(a, b, c):
    # Three strings pulled tight: the knot is the deepest of the three meetings.
    return max(meet(a, b), meet(b, c), meet(a, c), key=lambda place: depth[place])

def everybody(a):
    return sum(steps(a, b) for b in range(n))

while is_open():
    wait()
    letter = take()
    if letter.ask == 'three':
        answer(letter, table(*letter.friends))
    else:
        answer(letter, everybody(letter.at))
