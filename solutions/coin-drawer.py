# known[gate][amount]: (fewest coins, first coin), or None if it cannot be paid
known = {}
def learn(gate, toll):
    table = known.setdefault(gate, [(0, 0)])
    while len(table) <= toll:
        amount = len(table)
        best = None
        for c in drawer(gate, amount):
            rest = table[amount - c]
            if rest and (best is None or rest[0] + 1 < best[0]):
                best = (rest[0] + 1, c)
        table.append(best)
    return table
while is_open():
    wait()
    traveller = take()
    table = learn(traveller.gate, traveller.toll)
    left = traveller.toll
    if table[left] is None:
        turn_back(traveller)
        continue
    cash = []
    while left > 0:
        cash.append(table[left][1])
        left -= cash[-1]
    pay(traveller, cash)
