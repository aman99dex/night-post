n = 0
while is_open():
    wait()
    letter = take()
    home = stamp(letter.name)
    if letter.kind == 'write':
        write(letter, (home + n % 4) % SHELVES)
        n += 1
    else:
        read(letter, [(home + i) % SHELVES for i in range(4)])
