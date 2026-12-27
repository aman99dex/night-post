# Writes the whole way up on every landing.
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

ways = [[0]]
for place in range(1, n):
    ways.append([place] + ways[ABOVE[place]])

def meet(a, b):
    seen = set(ways[a])
    return next(place for place in ways[b] if place in seen)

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
