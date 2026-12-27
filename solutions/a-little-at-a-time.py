from heapq import heappush, heappop

def late_in(roll):
    before = roll.read()
    while before is not None:
        now = roll.read()
        if now is None:
            return
        if now - before > roll.beat:
            yield now
        before = now

def late_beats(rolls):
    heap = []
    for i, roll in enumerate(rolls):
        beats = late_in(roll)
        time = next(beats, None)
        if time is not None:
            heappush(heap, (time, i, roll.name, beats))
    while heap:
        time, i, name, beats = heappop(heap)
        yield time, name
        time = next(beats, None)
        if time is not None:
            heappush(heap, (time, i, name, beats))
