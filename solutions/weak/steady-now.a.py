# Pulls much harder, so that it gets there and stays there.
while is_open():
    for hoist in HOISTS:
        gap = hoist.goal - hoist.height
        hoist.pull(15 * gap)
    turn()
