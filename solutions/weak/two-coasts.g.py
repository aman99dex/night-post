# Never looks at the wind. Watches, waits for the key to end, and changes over.
here, there = 'east', 'west'
quiet = 0
key_until = 0
while is_open():
    n = load() * 1.15 // 50 + 1
    rent(here, n)
    rent(there, n * .7 if quiet == 0 else n)
    quiet = 0 if probe(here) else quiet + 1
    if quiet < 3:
        sign(here, 3)
        if lend_key(here, 2):
            key_until = beat() + 2
    else:
        sign(there, 3)
        if beat() >= key_until and lend_key(there, 2):
            here, there, quiet, key_until = there, here, 0, beat() + 2
    next_beat()
