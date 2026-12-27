# Quiet for 15 ms, but a long press is only noticed when it ends, and it is a click as well.
raw = [False] * BUTTONS
since = [0] * BUTTONS
down = [False] * BUTTONS
began = [0] * BUTTONS
while is_open():
    for b in range(BUTTONS):
        x = read(b)
        t = clock()
        if x != raw[b]:
            raw[b] = x
            since[b] = t
        elif t - since[b] >= 15 and x != down[b]:
            down[b] = x
            if x:
                began[b] = t
            else:
                if t - began[b] >= 1000:
                    stop(b)
                click(b)
