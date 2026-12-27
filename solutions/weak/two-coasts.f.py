# Balloons on the other coast cost money, so they are rented when they are needed.
home, spare = 'east', 'west'
silent = 0          # probes of home that failed in a row
key_ends = 0        # until this beat home may write

while is_open():
    need = int(load() * 1.1 / 50) + 1
    silent = 0 if probe(home) else silent + 1
    windy = wind(home) >= 5 and wind(spare) < 5

    rent(home, need)
    rent(spare, need if silent > 1 else 0)

    if silent >= 3:
        # It is a storm. Send the calls away, and wait for the key to end
        sign(spare, 4)
        if beat() >= key_ends and lend_key(spare, 3):
            key_ends = beat() + 3
            home, spare = spare, home
            silent = 0
    elif False and ready(spare) >= need and behind(spare) is not None:
        # Move before the storm comes: stop writing, let the copies finish, change over
        sign(spare, 4)
        lend_key(home, 0)
        if behind(spare) == 0:
            lend_key(spare, 3)
            key_ends = beat() + 3
            home, spare = spare, home
        else:
            key_ends = beat()
    else:
        sign(home, 4)
        if lend_key(home, 3):
            key_ends = beat() + 3
    next_beat()
