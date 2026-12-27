# remembers what each drawer gives. Biggest coin first, goes back when stuck, and gives up a branch that cannot beat the best so far
seen = {}
def coins(gate, left):
    if (gate, left) not in seen:
        seen[gate, left] = tuple(reversed(drawer(gate, left)))
    return seen[gate, left]
def search(gate, left, n, cash):
    global best
    if left == 0:
        best = (n, cash)
        return
    for c in coins(gate, left):
        if best is None or n + left / big[gate] < best[0]:
            search(gate, left - c, n + 1, (c, cash))
big = {}
while is_open():
    wait()
    traveller = take()
    if traveller.gate not in big:
        big[traveller.gate] = max(max(drawer(traveller.gate, x), default=0) for x in range(1, min(traveller.toll, 60)))
    best = None
    search(traveller.gate, traveller.toll, 0, None)
    if best is None:
        turn_back(traveller)
        continue
    cash, rest = [], best[1]
    while rest:
        c, rest = rest
        cash.append(c)
    pay(traveller, cash[::-1])
