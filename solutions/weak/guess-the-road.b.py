# "Sorted data is fast": every tray is sorted by kind, and then every gate is a fork.
while is_open():
    tray = sorted(next_tray(), key=lambda letter: letter.kind)
    for gate in GATES:
        for letter in tray:
            walk(letter, gate, fork(letter, gate))
