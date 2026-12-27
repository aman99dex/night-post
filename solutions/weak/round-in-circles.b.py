# Remembers the best of each room, and gives a room that is still open the value 0.
while is_open():
    wait()
    floor = take()
    crumbs = floor.crumbs
    ways = [[] for _ in crumbs]
    for a, b in floor.flaps:
        ways[a].append(b)
    best = {}

    def walk(room):
        if room not in best:
            best[room] = 0
            best[room] = crumbs[room] + max((walk(r) for r in ways[room]), default=0)
        return best[room]

    answer(floor, max(walk(r) for r in range(len(crumbs))))
