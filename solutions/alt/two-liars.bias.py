# Also learns how far the gyroscope is off, and takes that away.
state = {}
while is_open():
    for m in MACHINES:
        walk, lean, wrong, seen = state.get(m.name, (None, 0, 0, 0))
        if walk != m.walk:
            walk, lean, wrong, seen = m.walk, m.level, 0, 0
        lean += (m.spin - wrong) * 0.02
        seen += 1
        part = max(1 / seen, 0.05) / max(1, m.shake * m.shake / 16)
        miss = m.level - lean
        lean += part * miss
        if seen > 50:
            wrong -= 0.02 * part * miss
        state[m.name] = (walk, lean, wrong, seen)
        m.lean_is(lean)
    turn()
