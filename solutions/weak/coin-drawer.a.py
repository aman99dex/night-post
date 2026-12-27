# tries every coin at every step, with no memory
def ways(gate, left):
    if left == 0:
        return ()
    best = None
    for c in drawer(gate, left):
        rest = ways(gate, left - c)
        if rest is not None and (best is None or len(rest) + 1 < len(best)):
            best = (c,) + rest
    return best
while is_open():
    wait()
    traveller = take()
    best = ways(traveller.gate, traveller.toll)
    if best is None:
        turn_back(traveller)
    else:
        pay(traveller, best)
