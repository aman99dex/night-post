# Nobody can meet head-on if every lane has one direction. Then waiting politely is enough,
# except in front of a full bay: there the one inside waits too. So drive on, once round.
from collections import deque

EAST, WEST = (1, 9), (5, 13)
SOUTH, NORTH = (13, 37), (1, 25)

def steps(square):
    x, y = square
    out = []
    if YARD[y][x] == 'o':
        return [(x, b) for b in (y - 1, y + 1) if YARD[b][x] == '.']
    if y in EAST:
        out.append((x + 1, y))
    if y in WEST:
        out.append((x - 1, y))
    if x in SOUTH:
        out.append((x, y + 1))
    if x in NORTH:
        out.append((x, y - 1))
    for b in (y - 1, y + 1):
        if YARD[b][x] == 'o':
            out.append((x, b))
    return [(a, b) for a, b in out if YARD[b][a] != '#']

back = {}
for y in range(len(YARD)):
    for x in range(len(YARD[0])):
        if YARD[y][x] != '#':
            for n in steps((x, y)):
                back.setdefault(n, []).append((x, y))

maps = {}

def arrows(goal):
    if goal not in maps:
        dist = {goal: 0}
        todo = deque([goal])
        while todo:
            here = todo.popleft()
            for n in back.get(here, []):
                if n not in dist:
                    dist[n] = dist[here] + 1
                    todo.append(n)
        maps[goal] = dist
    return maps[goal]

while is_open():
    open_jobs = jobs()
    for m in MACHINES:
        if not m.job:
            for job in open_jobs:
                need = arrows(job.start).get(m.at) + arrows(job.end)[job.start] + arrows(m.home)[job.end]
                if m.power > need + 40:
                    give(m, job)
                    open_jobs.remove(job)
                    break
    taken = {m.at for m in MACHINES}
    for m in MACHINES:
        goal = m.goal or m.home
        if m.at != goal:
            dist = arrows(goal)
            best = min(steps(m.at), key=lambda s: dist.get(s, 999))
            if best in taken and YARD[best[1]][best[0]] == 'o':
                best = min((s for s in steps(m.at) if YARD[s[1]][s[0]] == '.'), key=lambda s: dist.get(s, 999), default=best)
            if best not in taken:
                taken.add(best)
                go(m, best)
    beat()
