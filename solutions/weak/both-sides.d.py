# Small gap, small lots: lean hard against the position.
def quote(market):
    middle = market.seen - 2 * market.position
    return middle - 3, middle + 3
