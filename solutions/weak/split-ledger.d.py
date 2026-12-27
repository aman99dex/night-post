seen = {}
while is_open():
    wait()
    letter = take()
    name = letter.name
    home = stamp(name)
    n = seen.get(name, 0)
    if letter.kind == 'write':
        write(letter, (home + n % (1 + n // 40)) % SHELVES)
        seen[name] = n + 1
    else:
        read(letter, [home % SHELVES])
