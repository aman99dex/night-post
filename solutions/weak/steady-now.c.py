# Pulls by the gap and remembers the weight. Nothing brakes.
carry = {hoist.name: 0 for hoist in HOISTS}
while is_open():
    for hoist in HOISTS:
        gap = hoist.goal - hoist.height
        carry[hoist.name] += 1.0 * gap / 50
        hoist.pull(2 * gap + max(-100, min(100, carry[hoist.name])))
    turn()
