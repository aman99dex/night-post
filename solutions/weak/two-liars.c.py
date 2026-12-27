# Mostly the gyroscope, and a little of the level in every turn.
lean = {}
walk = {}

while is_open():
    for m in MACHINES:
        if walk.get(m.name) != m.walk:
            walk[m.name] = m.walk
            lean[m.name] = m.level
        lean[m.name] = 0.995 * (lean[m.name] + m.spin * 0.02) + 0.005 * m.level
        m.lean_is(lean[m.name])
    turn()
