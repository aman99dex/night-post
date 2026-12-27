# Only two gaps: one for a calm hour, one for a wild one.
before = [0, 0, 0, 0, 0, 0]

def quote(market):
    if market.beat == 0:
        for i in range(6):
            before[i] = market.seen
    before.append(market.seen)
    before.pop(0)
    moved = sum(abs(before[i + 1] - before[i]) for i in range(5))
    half = 14 if moved > 8 else 4
    lean = market.position * (2 if moved > 8 else 1)
    return market.seen - lean - half, market.seen - lean + half
