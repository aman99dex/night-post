# To be safe, waits for 110 quiet milliseconds. Short presses and quick double presses disappear.
raw = [False] * BUTTONS
since = [0] * BUTTONS
state = ['up'] * BUTTONS
began = [0] * BUTTONS

while is_open():
    for b in range(BUTTONS):
        x = read(b)
        t = clock()
        if x != raw[b]:
            raw[b] = x
            since[b] = t
        elif t - since[b] >= 110:
            s = state[b]
            if x and s == 'up':
                state[b] = 'down'
                began[b] = since[b]
            elif not x and s != 'up':
                state[b] = 'up'
                if s == 'down':
                    click(b)
        if state[b] == 'down' and t - began[b] >= 1000:
            state[b] = 'stopped'
            stop(b)
