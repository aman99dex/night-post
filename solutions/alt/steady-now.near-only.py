# Remembers only when the crate is close, and lets the motor out slowly.
state = {}
while is_open():
    for hoist in HOISTS:
        carry, last, power = state.get(hoist.name, (0, hoist.height, 0))
        gap = hoist.goal - hoist.height
        speed = (hoist.height - last) / 0.02
        if abs(gap) < 25:
            carry = carry + 2 * gap * 0.02
        want = 4 * gap + carry - 2 * speed
        want = max(-100, min(100, want))
        power = max(power - 30, min(power + 30, want))
        state[hoist.name] = (carry, hoist.height, power)
        hoist.pull(power)
    turn()
