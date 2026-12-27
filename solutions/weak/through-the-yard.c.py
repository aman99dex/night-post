from collections import deque
from heapq import heappush, heappop

def near(square):
    x, y = square
    return (x + 1, y), (x, y + 1), (x - 1, y), (x, y - 1)

def price(square):
    space = room(square)
    if space < 2:
        return None
    ticks = 3 if ground(square) == '~' else 1
    return ticks

def plain(start, goal):
    before = {start: None}
    todo = deque([start])
    while goal not in before:
        here = todo.popleft()
        for square in near(here):
            if square not in before and room(square):
                before[square] = here
                todo.append(square)
    way = []
    while goal != start:
        way.append(goal)
        goal = before[goal]
    way.reverse()
    return way

def plan(start, goal):
    gx, gy = goal
    paid = {start: 0}
    before = {}
    heap = [(0, 0, start)]
    while heap:
        guess, so_far, here = heappop(heap)
        if here == goal:
            break
        if so_far > paid[here]:
            continue
        for square in near(here):
            p = price(square)
            if p is None:
                continue
            total = so_far + p
            if total < paid.get(square, 1e9):
                paid[square] = total
                before[square] = here
                x, y = square
                heappush(heap, (total + abs(x - gx) + abs(y - gy), total, square))
    if goal not in before:
        return plain(start, goal)
    way = []
    while goal != start:
        way.append(goal)
        goal = before[goal]
    way.reverse()
    return way

while is_open():
    news()
    for square in plan(PIP.at, PIP.goal):
        if not step(square) or news():
            break
