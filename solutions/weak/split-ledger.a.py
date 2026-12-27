while is_open():
    wait()
    letter = take()
    shelf = stamp(letter.name) % SHELVES
    if letter.kind == 'write':
        write(letter, shelf)
    else:
        read(letter, [shelf])
