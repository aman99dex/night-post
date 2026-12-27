# When the motor is at its end, the memory gives back what could not be used.
carry = [0, 0, 0, 0]
last = [hoist.height for hoist in HOISTS]
while is_open():
    for i in range(len(HOISTS)):
        hoist = HOISTS[i]
        gap = hoist.goal - hoist.height
        speed = (hoist.height - last[i]) * 50
        last[i] = hoist.height
        want = 3 * gap - 1.3 * speed + carry[i]
        got = max(-100, min(100, want))
        carry[i] += (1.2 * gap + 1.0 * (got - want)) / 50
        hoist.pull(got)
    turn()
