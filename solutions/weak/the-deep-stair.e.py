# Always the colour that needs the least soap next, from every first colour.
from collections import deque
from functools import cache

def most_through(pipes, goal):
    end = goal
    room = {}
    near = {}
    for a, b in pipes:
        room[a, b] = room.get((a, b), 0) + 1
        room.setdefault((b, a), 0)
        near.setdefault(a, set()).add(b)
        near.setdefault(b, set()).add(a)
    total = 0
    while True:
        came_from = {0: None}
        line = deque([0])
        while line and end not in came_from:
            here = line.popleft()
            for there in near.get(here, ()):
                if there not in came_from and room[here, there]:
                    came_from[there] = here
                    line.append(there)
        if end not in came_from:
            return total
        total += 1
        while end != 0:
            before = came_from[end]
            room[before, end] -= 1
            room[end, before] += 1
            end = before
        end = goal

def richer(letter):
    best = [1.0] * letter.n
    for _ in range(letter.n):
        changed = False
        for a, b, give, get in letter.data:
            if best[a] * get / give > best[b] * 1.000001:
                best[b] = best[a] * get / give
                changed = True
        if not changed:
            return False
    return True

def keepers(letter):
    n = letter.n
    pipes = [(0, 1 + k) for k in range(n)]
    pipes += [(1 + k, 1 + n + d) for k, d in letter.data]
    pipes += [(1 + n + d, 2 * n + 1) for d in range(n)]
    return most_through(pipes, 2 * n + 1)

def passages(letter):
    both = [(a, b) for a, b in letter.data] + [(b, a) for a, b in letter.data]
    return most_through(both, letter.n - 1)

def between(letter):
    n, up = letter.n, letter.data
    depth = [0] * n
    for x in range(1, n):
        depth[x] = depth[up[x]] + 1
    jump = [up]
    while 2 ** len(jump) < n:
        last = jump[-1]
        jump.append([last[last[x]] for x in range(n)])
    total = 0
    for a, b in letter.pairs:
        total += depth[a] + depth[b]
        if depth[a] < depth[b]:
            a, b = b, a
        extra, k = depth[a] - depth[b], 0
        while extra:
            if extra & 1:
                a = jump[k][a]
            extra >>= 1
            k += 1
        if a != b:
            for rope in reversed(jump):
                if rope[a] != rope[b]:
                    a, b = rope[a], rope[b]
            a = up[a]
        total -= 2 * depth[a]
    return total

def secret(letter):
    n = letter.n
    tells = [[] for _ in range(n)]
    hears = [[] for _ in range(n)]
    for a, b in letter.data:
        tells[a].append(b)
        hears[b].append(a)
    order, seen = [], set()
    def down(x):
        seen.add(x)
        for y in tells[x]:
            if y not in seen:
                down(y)
        order.append(x)
    for x in range(n):
        if x not in seen:
            down(x)
    group = {}
    count = 0
    for x in reversed(order):
        if x not in group:
            group[x] = x
            stack, outside = [x], False
            while stack:
                here = stack.pop()
                for y in hears[here]:
                    if y not in group:
                        group[y] = x
                        stack.append(y)
                    elif group[y] != x:
                        outside = True
            if not outside:
                count += 1
    return count

def brush(letter):
    results = []
    for first in range(letter.n):
        left, last, total = set(range(letter.n)) - {first}, first, 0
        while left:
            here = last
            last = min(left, key=lambda c: letter.data[here][c])
            total += letter.data[here][last]
            left.remove(last)
        results.append(total)
    return min(results)

def coal(letter):
    n = letter.n
    before = [0]
    for size in letter.data:
        before.append(before[-1] + size)
    @cache
    def least(i, j):
        if i == j:
            return 0
        return before[j + 1] - before[i] + min(least(i, k) + least(k + 1, j) for k in range(i, j))
    return least(0, n - 1)

DOORS = {1: richer, 2: keepers, 3: passages, 4: between, 5: secret, 6: brush, 7: coal}
while is_open():
    wait()
    letter = take()
    answer(letter, DOORS[letter.door](letter))
