# A timetable in a class. Machines always go home between jobs that are far apart in time.
from heapq import heappush, heappop

class Timetable:
    def __init__(self):
        self.cells = {}
        self.moves = set()
        self.stands = {}

    def free(self, square, beat):
        return (square, beat) not in self.cells and self.stands.get(square, 10 ** 9) > beat

    def quiet(self, square, beat):
        for (s, b) in self.cells:
            if s == square and b >= beat:
                return False
        return True

    def find(self, a, b, now):
        heap = [(far(a, b), now, a, None)]
        seen = {}
        while heap:
            f, t, here, prev = heappop(heap)
            if (here, t) in seen:
                continue
            seen[here, t] = prev
            if here == b and self.quiet(b, t):
                way = [here]
                while seen[here, t] is not None:
                    here = seen[here, t]
                    t -= 1
                    way.append(here)
                return way[::-1]
            if t - now > 200:
                return None
            x, y = here
            for q in ((x, y), (x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if YARD[q[1]][q[0]] != '#' and (q, t + 1) not in seen and self.free(q, t + 1) and (q, here, t) not in self.moves:
                    heappush(heap, (t + 1 - now + far(q, b), t + 1, q, here))
        return None

    def book(self, way, now):
        for i in range(1, len(way)):
            self.cells[way[i], now + i] = True
            self.moves.add((way[i - 1], way[i], now + i - 1))
        self.stands[way[-1]] = now + len(way) - 1

    def forget(self, now):
        self.cells = {k: v for k, v in self.cells.items() if k[1] >= now}
        self.moves = {m for m in self.moves if m[2] >= now}

table = Timetable()
for m in MACHINES:
    table.stands[m.at] = 0
todo = {m.id: [] for m in MACHINES}
now = 0
while is_open():
    if now % 10 == 0:
        table.forget(now)
    for m in MACHINES:
        if todo[m.id]:
            continue
        if m.job is None:
            for job in jobs():
                trip = far(m.at, job.start) + far(job.start, job.end) + far(job.end, m.home)
                if m.power >= trip * 1.3 + 20:
                    give(m, job)
                    break
        goal = m.goal or m.home
        if goal == m.at or goal in table.stands:
            continue
        old = table.stands.pop(m.at)
        way = table.find(m.at, goal, now)
        if way:
            table.book(way, now)
            todo[m.id] = way[1:]
        else:
            table.stands[m.at] = old
    for m in MACHINES:
        if todo[m.id]:
            go(m, todo[m.id].pop(0))
    beat()
    now += 1
