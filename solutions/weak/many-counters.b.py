while is_open():
    wait()
    letter = take()
    send(letter, min(range(COUNTERS), key=line))
