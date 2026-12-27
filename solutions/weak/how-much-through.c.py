# The flow is right. For the proof it names every landing it can reach with the stream.
from collections import deque

def find_way(below, room, sea):
    came_from = {0: None}
    line = deque([0])
    while line and sea not in came_from:
        here = line.popleft()
        for there in below[here]:
            if there not in came_from and room[here, there] > 0:
                came_from[there] = here
                line.append(there)
    return came_from

while is_open():
    wait()
    letter = take()
    sea = letter.sea
    below = {place: [] for place in range(sea + 1)}
    room = {}
    for a, b, width in letter.pipes:
        below[a].append(b)
        below[b].append(a)
        room[a, b] = width
        room[b, a] = 0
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
            room[b, a] += amount
    above = {0}
    line = [0]
    pipes = {(a, b) for a, b, _ in letter.pipes}
    for here in line:
        for there in below[here]:
            if there not in above and (here, there) in pipes and room[here, there] > 0:
                above.add(there)
                line.append(there)
    prove(letter, above)
