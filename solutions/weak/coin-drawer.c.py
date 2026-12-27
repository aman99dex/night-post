# remembers every amount, but forgets that each gate has its own coins
known = {0: (0, 0)}
def fewest(gate, left):
    if left not in known:
        best = None
        for c in drawer(gate, left):
            rest = fewest(gate, left - c)
            if rest and (best is None or rest[0] + 1 < best[0]):
                best = (rest[0] + 1, c)
        known[left] = best
    return known[left]
while is_open():
    wait()
    traveller = take()
    left, cash = traveller.toll, []
    if fewest(traveller.gate, left) is None:
        turn_back(traveller)
        continue
    while left > 0:
        cash.append(known[left][1])
        left -= cash[-1]
    pay(traveller, cash)
