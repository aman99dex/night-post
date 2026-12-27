# Blend while the level is calm. Ignore it while the machine stamps.
# At the start of a walk, take the plain average of what the level says.
state = {}
while is_open():
    for m in MACHINES:
        walk, lean, seen = state.get(m.name, (None, 0, 0))
        if walk != m.walk:
            walk, lean, seen = m.walk, m.level, 0
        lean += m.spin * 0.02
        seen += 1
        if m.shake < 10:
            part = max(0.03, 1 / seen)
            lean += part * (m.level - lean)
        state[m.name] = (walk, lean, seen)
        m.lean_is(lean)
    turn()
