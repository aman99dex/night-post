# Finds the groups in one pass, with the lowest number that each room can still reach.
def most(crumbs, flaps):
    n = len(crumbs)
    ways = [[] for _ in range(n)]
    for a, b in flaps:
        ways[a].append(b)
    number, low, stack, on = {}, {}, [], set()
    best = [0] * n

    def visit(room):
        number[room] = low[room] = len(number)
        stack.append(room)
        on.add(room)
        for r in ways[room]:
            if r not in number:
                visit(r)
                low[room] = min(low[room], low[r])
            elif r in on:
                low[room] = min(low[room], number[r])
        if low[room] == number[room]:
            group = []
            while True:
                r = stack.pop()
                on.discard(r)
                group.append(r)
                if r == room:
                    break
            below = max([best[y] for x in group for y in ways[x]], default=0)
            total = sum(crumbs[r] for r in group) + below
            for r in group:
                best[r] = total

    for room in range(n):
        if room not in number:
            visit(room)
    return max(best)


while is_open():
    wait()
    floor = take()
    answer(floor, most(floor.crumbs, floor.flaps))
