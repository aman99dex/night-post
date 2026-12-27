# Sorts always, walks both short sides, and never notices the gate that follows the row.
while is_open():
    tray = sorted(next_tray(), key=lambda letter: letter.kind)
    for gate in GATES:
        for letter in tray:
            if gate.quiet and gate.yes < 10:
                both(letter, gate)
            else:
                walk(letter, gate, fork(letter, gate))
