# The way with the fewest roads.
from collections import deque
came_from = {OFFICE: None}
queue = deque([OFFICE])
while queue:
    here = queue.popleft()
    for road in roads(here):
        if road.to not in came_from:
            came_from[road.to] = here
            queue.append(road.to)
while is_open():
    wait()
    letter = take()
    path = [letter.to]
    while path[-1] != OFFICE:
        path.append(came_from[path[-1]])
    path.reverse()
    send(letter, path)
