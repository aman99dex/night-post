turn = 0
while is_open():
    wait()
    letter = take()
    if letter.kind == 'write':
        write(letter, turn)
        turn = (turn + 1) % SHELVES
    else:
        read(letter, range(SHELVES))
