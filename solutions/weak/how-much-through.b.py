# Never changes its mind, but always takes the widest way first.
from heapq import heappush, heappop

def find_way(below, room, sea):
    came_from = {}
    line = [(-10**9, 0, None)]
    while line and sea not in came_from:
        width, here, before = heappop(line)
        if here in came_from:
            continue
        came_from[here] = before
        for there in below[here]:
            if there not in came_from and room[here, there] > 0:
                heappush(line, (max(width, -room[here, there]), there, here))
    return came_from

while is_open():
    wait()
    letter = take()
    sea = letter.sea
    below = {place: [] for place in range(sea + 1)}
    room = {}
    for a, b, width in letter.pipes:
        below[a].append(b)
        room[a, b] = width
    while True:
        came_from = find_way(below, room, sea)
        if sea not in came_from:
            break
        way = [sea]
        while way[-1] != 0:
            way.append(came_from[way[-1]])
        way.reverse()
        amount = min(room[a, b] for a, b in zip(way, way[1:]))
        push(letter, way, amount)
        for a, b in zip(way, way[1:]):
            room[a, b] -= amount
    prove(letter, came_from)
