seen = {}
def spread(name):
    return min(SHELVES, 1 + seen.get(name, 0) // 40)
while is_open():
    wait()
    letter = take()
    name = letter.name
    home = stamp(name)
    k = spread(name)
    if letter.kind == 'write':
        n = seen.get(name, 0)
        write(letter, (home + n % k) % SHELVES)
        seen[name] = n + 1
    else:
        read(letter, [(home + i) % SHELVES for i in range(k)])
