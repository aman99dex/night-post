# The gap follows the price. The lots will even out by themselves, half buy and half sell.
wall = []

def quote(market):
    if market.beat == 0:
        wall.clear()
    wall.append(market.seen)
    last = wall[-11:]
    move = sum(abs(b - a) for a, b in zip(last, last[1:])) / 10
    half = round(3 + 3 * move)
    return market.seen - half, market.seen + half
