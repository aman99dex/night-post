from heapq import heappush, heappop

who = {}       # (square, beat) -> the machine that will stand there
parked = {}    # square -> the beat from which a machine stands there until it gets a new plan
last = {}      # square -> the last beat in which somebody passes
plans = [[] for m in MACHINES]
now = 0

roads = {}     # square -> the squares a machine can stand on one beat later
for y in range(len(YARD)):
    for x in range(len(YARD[0])):
        if YARD[y][x] != '#':
            roads[x, y] = tuple((a, b) for a, b in ((x, y), (x + 1, y), (x, y + 1), (x - 1, y), (x, y - 1)) if YARD[b][a] != '#')

def plan(m, goal):
    start = m.at
    if goal in parked and goal != start:
        return False
    del parked[start]
    heap = [(far(start, goal), 0, start)]
    before = {(start, 0): None}
    while heap:
        guess, minus, here = heappop(heap)
        t = -minus
        if here == goal and last.get(goal, 0) < now + t:
            way = []
            while t > 0:
                way.append(here)
                here = before[here, t]
                t -= 1
            plans[m.id] = way
            for i, square in enumerate(reversed(way)):
                who[square, now + i + 1] = m.id
                last[square] = now + i + 1
            parked[goal] = now + len(way)
            return True
        if t > 150:
            break
        then = now + t + 1
        for square in roads[here]:
            if (square, t + 1) in before or (square, then) in who or parked.get(square, then) < then:
                continue
            before[square, t + 1] = here
            heappush(heap, (t + 1 + far(square, goal), -t - 1, square))
    parked[start] = 0
    return False

def needs(m, job):
    return far(m.at, job.start) + far(job.start, job.end) + far(job.end, m.home) + 60

for m in MACHINES:
    parked[m.at] = 0

while is_open():
    for m in MACHINES:
        if plans[m.id]:
            continue
        if not m.job:
            can = [job for job in jobs() if m.power > needs(m, job)]
            if can:
                give(m, min(can, key=lambda job: far(m.at, job.start)))
        goal = m.goal or m.home
        if goal != m.at:
            plan(m, goal)
    for m in MACHINES:
        if plans[m.id]:
            square = plans[m.id][-1]
            if far(m.at, square) > 1:
                plans[m.id] = []     # we were pushed out of our timetable
                parked[m.at] = now
            else:
                go(m, plans[m.id].pop())
    beat()
    now += 1
