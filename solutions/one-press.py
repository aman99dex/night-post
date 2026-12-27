# Believe a level only when it has been quiet for 15 ms. Actions come from the belief, not from the wire.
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
        elif t - since[b] >= 15:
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
    delay(1)        # a look every 2 or 3 ms is enough, and the chip can rest
