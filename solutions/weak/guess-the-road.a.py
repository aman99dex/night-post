# "A program without forks is always faster": both sides wherever it is allowed.
while is_open():
    for letter in next_tray():
        for gate in GATES:
            if gate.quiet:
                both(letter, gate)
            else:
                walk(letter, gate, fork(letter, gate))
