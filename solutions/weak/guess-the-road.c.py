# Walks both short sides, and keeps the order of the tray everywhere else.
while is_open():
    tray = next_tray()
    for gate in GATES:
        for letter in tray:
            if gate.quiet and gate.yes + gate.no < 10:
                both(letter, gate)
            else:
                walk(letter, gate, fork(letter, gate))
