# Repeats until no price falls any more.
while is_open():
    wait()
    letter = take()
    cost = {letter.start: 0}
    came_from = {}
    quiet = False
    while not quiet:
        quiet = True
        for a, b, toll in letter.roads:
            if a in cost and (b not in cost or cost[a] + toll < cost[b]):
                cost[b] = cost[a] + toll
                came_from[b] = a
                quiet = False
    path = [letter.goal]
    while path[-1] != letter.start:
        path.append(came_from[path[-1]])
    send(letter, path[::-1])
