# Knows the answer to 'all' for every landing, but still climbs one landing at a time.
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
    while a != b:
        if depth[a] >= depth[b]:
            a = ABOVE[a]
        else:
            b = ABOVE[b]
    return a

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
