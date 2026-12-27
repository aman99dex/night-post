# Uses yield, but does all the work before the first one.
def late_beats(rolls):
    late = []
    for roll in rolls:
        before = roll.read()
        while before is not None:
            now = roll.read()
            if now is not None and now - before > roll.beat:
                late.append((now, roll.name))
            before = now
    for beat in sorted(late):
        yield beat
