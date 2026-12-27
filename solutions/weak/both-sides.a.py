# The same safe gap all the time, and the middle leans against the lots.
def quote(market):
    middle = market.seen - market.position
    return middle - 6, middle + 6
