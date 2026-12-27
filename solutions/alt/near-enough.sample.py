# No small walls: measure a handful of cards from everywhere, and begin the walk at the best of them.
def walk(thought, start, keep):
    dist = {start: apart(thought, start)}
    best = [start]
    done = set()
    while True:
        open_ends = [c for c in best if c not in done]
        if not open_ends:
            return best
        card = open_ends[0]
        done.add(card)
        for other in near(card):
            if other not in dist:
                dist[other] = apart(thought, other)
                best.append(other)
        best = sorted(best, key=dist.get)[:keep]

while is_open():
    wait()
    thought = take()
    some = CARDS[::max(1, len(CARDS) // 60)]
    start = min(some, key=lambda c: apart(thought, c))
    answer(thought, walk(thought, start, 16)[:5])
