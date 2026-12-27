# All three voices, but the brake listens to the gap.
carry = {hoist.name: 0 for hoist in HOISTS}
last = {hoist.name: 0 for hoist in HOISTS}
while is_open():
    for hoist in HOISTS:
        name = hoist.name
        gap = hoist.goal - hoist.height
        change = (gap - last[name]) * 50
        last[name] = gap
        power = 4 * gap + 1.5 * change + carry[name]
        if -100 < power < 100:
            carry[name] += 1.5 * gap / 50
        hoist.pull(power)
    turn()
