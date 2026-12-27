# Take turns, and skip the empty chairs.
turn = 0
gone = set()
while is_open():
    wait()
    letter = take()
    while turn in gone: turn = (turn + 1) % COUNTERS
    if send(letter, turn) == 0: gone.add(turn)
    turn = (turn + 1) % COUNTERS
