# Believes the first edge and then ignores the wire for 30 ms. Quick, and fooled by every twitch.
down = [False] * BUTTONS
deaf = [0] * BUTTONS
began = [0] * BUTTONS
stopped = [False] * BUTTONS
while is_open():
    for b in range(BUTTONS):
        x = read(b)
        t = clock()
        if t >= deaf[b] and x != down[b]:
            down[b] = x
            deaf[b] = t + 30
            if x:
                began[b] = t
                stopped[b] = False
            elif not stopped[b]:
                click(b)
        if down[b] and not stopped[b] and t - began[b] >= 1000:
            stopped[b] = True
            stop(b)
