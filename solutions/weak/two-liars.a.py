# The level knows where down is. Just ask it.
while is_open():
    for m in MACHINES:
        m.lean_is(m.level)
    turn()
