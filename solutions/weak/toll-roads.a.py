# Remembers the ways until the next notice, but follows roads in any order and corrects itself later.
def learn_all():
    cost = {OFFICE: 0}
    came_from = {}
    todo = [OFFICE]
    while todo:
        here = todo.pop()
        for road in roads(here):
            price = cost[here] + road.toll
            if road.to not in cost or price < cost[road.to]:
                cost[road.to] = price
                came_from[road.to] = here
                todo.append(road.to)
    return came_from

seen = 0
while is_open():
    wait()
    letter = take()
    n = notice()
    if n != seen:
        came_from = learn_all()
        seen = n
    path = [letter.to]
    while path[-1] != OFFICE:
        path.append(came_from[path[-1]])
    path.reverse()
    send(letter, path)
