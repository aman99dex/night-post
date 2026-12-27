# A heap of the next things to do, with a long clock.
import heapq
raw = clock()
total = raw
plan = []
for e in ENGINES:
    heapq.heappush(plan, (total + (e.first - total) % 65536, 'open', e.number, e.drop, e.every))
while is_open():
    now = clock()
    total += (now - raw) % 65536
    raw = now
    while plan and plan[0][0] <= total:
        at, what, n, drop, every = heapq.heappop(plan)
        if what == 'open':
            valve(n, True)
            heapq.heappush(plan, (total + drop, 'shut', n, drop, every))
            heapq.heappush(plan, (at + every, 'open', n, drop, every))
        else:
            valve(n, False)
    deck = caller()
    if deck:
        reply(deck)
    delay(3)
