from heapq import heappush, heappop

KEEP = 24     # how many good cards to hold while walking

def walk(thought, start, wall, keep):
    """The cards nearest to a thought on one wall, nearest first."""
    first = apart(thought, start)
    seen = {start}
    todo = [(first, start)]        # cards whose strings are not followed yet
    best = [(-first, start)]       # the best cards so far, the worst of them on top
    while todo:
        far, card = heappop(todo)
        if len(best) == keep and far > -best[0][0]:
            break                  # even the nearest open end is worse than all we hold
        for other in near(card, wall):
            if other in seen:
                continue
            seen.add(other)
            far = apart(thought, other)
            if len(best) < keep or far < -best[0][0]:
                heappush(todo, (far, other))
                heappush(best, (-far, other))
                if len(best) > keep:
                    heappop(best)
    return [card for far, card in sorted(best, reverse=True)]

while is_open():
    wait()
    thought = take()
    card = TOP
    for wall in range(WALLS - 1, 0, -1):     # long strings first
        card = walk(thought, card, wall, 1)[0]
    answer(thought, walk(thought, card, 0, KEEP)[:5])
