# Pulls by the gap and brakes by the speed. Nothing remembers the weight.
last = {hoist.name: hoist.height for hoist in HOISTS}
while is_open():
    for hoist in HOISTS:
        gap = hoist.goal - hoist.height
        speed = (hoist.height - last[hoist.name]) * 50
        last[hoist.name] = hoist.height
        hoist.pull(4 * gap - 1.5 * speed)
    turn()
