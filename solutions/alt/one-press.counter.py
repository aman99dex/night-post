# Looks at all buttons every 5 ms and counts how often the wire says the opposite of the belief. Four times in a row is enough.
state = [False] * BUTTONS
streak = [0] * BUTTONS
began = [0] * BUTTONS
held = [False] * BUTTONS
tick = clock()
while is_open():
    now = clock()
    if now < tick:
        delay(tick - now)
    tick = clock() + 5
    for b in range(BUTTONS):
        now = clock()
        if read(b) == state[b]:
            streak[b] = 0
        else:
            streak[b] += 1
            if streak[b] == 4:
                streak[b] = 0
                state[b] = not state[b]
                if state[b]:
                    began[b] = now
                    held[b] = False
                elif not held[b]:
                    click(b)
        if state[b] and not held[b] and now - began[b] >= 1000:
            held[b] = True
            stop(b)
