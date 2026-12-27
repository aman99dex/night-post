# Right about loops, but looks for them everywhere, also where nobody can go.
while is_open():
    wait()
    letter = take()
    cost = {place: 0 for place in range(letter.landings)}
    came_from = {}
    for _ in range(letter.landings):
        changed = None
        for a, b, toll in letter.roads:
            if a in cost and (b not in cost or cost[a] + toll < cost[b]):
                cost[b] = cost[a] + toll
                came_from[b] = a
                changed = b
        if changed is None:
            break
    if changed is None:
        cost = {letter.start: 0}
        came_from = {}
        for _ in range(letter.landings):
            for a, b, toll in letter.roads:
                if a in cost and (b not in cost or cost[a] + toll < cost[b]):
                    cost[b] = cost[a] + toll
                    came_from[b] = a
        path = [letter.goal]
        while path[-1] != letter.start:
            path.append(came_from[path[-1]])
        send(letter, path[::-1])
        continue
    for _ in range(letter.landings):
        changed = came_from[changed]
    loop = [changed]
    while came_from[loop[-1]] != changed:
        loop.append(came_from[loop[-1]])
    brick(letter, loop[::-1])
