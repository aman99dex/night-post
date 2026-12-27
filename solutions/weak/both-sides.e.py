# A gap wide enough for every storm.
def quote(market):
    middle = market.seen - market.position
    return middle - 12, middle + 12
