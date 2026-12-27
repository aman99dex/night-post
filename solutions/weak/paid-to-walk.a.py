# Always goes on from the cheapest landing that is not finished yet.
# Roads that pay break that rule, so first lift every toll by the same amount until none is below 0.
from heapq import heappush, heappop

while is_open():
    wait()
    letter = take()
    leaving = {place: [] for place in range(letter.landings)}
    lift = -min(0, min(toll for _, _, toll in letter.roads))
    for a, b, toll in letter.roads:
        leaving[a].append((b, toll + lift))
    cost = {letter.start: 0}
    came_from = {}
    finished = set()
    line = [(0, letter.start)]
    while line:
        _, here = heappop(line)
        if here in finished:
            continue
        finished.add(here)
        for there, toll in leaving[here]:
            price = cost[here] + toll
            if there not in finished and (there not in cost or price < cost[there]):
                cost[there] = price
                came_from[there] = here
                heappush(line, (price, there))
    path = [letter.goal]
    while path[-1] != letter.start:
        path.append(came_from[path[-1]])
    path.reverse()
    send(letter, path)
