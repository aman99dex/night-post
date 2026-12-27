# Three ways through a gate. Each one is right somewhere.
#   both sides are short and quiet:   walk both, and there is nothing to guess
#   the kind of letter decides:       fork, with the tray sorted by kind
#   the answers follow the row:       fork, in the order in which the letters lie
def straight(tray):
    return tray


def by_kind(tray):
    piles = {}
    for letter in tray:
        piles.setdefault(letter.kind, []).append(letter)
    return [letter for pile in piles.values() for letter in pile]


cost = {}             # (gate, order) -> wrong guesses in the last tray that tried it
trays = 0

while is_open():
    tray = next_tray()
    trays += 1
    sorted_tray = by_kind(tray)
    for gate in GATES:
        if gate.quiet and gate.yes + gate.no < 10:
            for letter in tray:
                both(letter, gate)
            continue
        a, b = cost.get((gate.id, 0), 0), cost.get((gate.id, 1), 0)
        way = 0 if a <= b else 1
        if trays % 10 == gate.id:        # now and then try the other order again
            way = 1 - way
        before = wrong(gate)
        for letter in (sorted_tray if way else tray):
            walk(letter, gate, fork(letter, gate))
        cost[gate.id, way] = wrong(gate) - before
