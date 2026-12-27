while is_open():
    wait()
    letter = take()
    lines = board()
    send(letter, min(range(COUNTERS), key=lambda c: lines[c]))
