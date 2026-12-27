# Tries every way on the first trays, writes the best one down, and never looks again.
best = {}
seen = {}
n = 0
while is_open():
    tray = next_tray()
    n += 1
    kinds = sorted(tray, key=lambda letter: letter.kind)
    for gate in GATES:
        if gate.quiet and gate.yes + gate.no < 10:
            for letter in tray:
                both(letter, gate)
            continue
        way = n % 2 if n <= 8 else best.setdefault(gate.id, min((0, 1), key=lambda k: seen[gate.id, k]))
        before = wrong(gate)
        for letter in (kinds if way else tray):
            walk(letter, gate, fork(letter, gate))
        seen[gate.id, way] = wrong(gate) - before
