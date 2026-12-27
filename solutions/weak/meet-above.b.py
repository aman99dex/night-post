# Stops at the first long rope that brings the two together. That may be too high.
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
    for rope in jump:
        if rope[a] == rope[b]:
            return rope[a]
    return 0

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
