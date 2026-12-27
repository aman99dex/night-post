# The gap follows the price, and one side closes early, at 4 lots.
wall = []

def quote(market):
    if market.beat == 0:
        wall.clear()
    wall.append(market.seen)
    last = wall[-11:]
    move = sum(abs(b - a) for a, b in zip(last, last[1:])) / 10
    half = round(3 + 3 * move)
    bid = market.seen - half if market.position < 4 else None
    ask = market.seen + half if market.position > -4 else None
    return bid, ask
