# Lazy, but one roll after the other: the order of time is lost.
def late_beats(rolls):
    for roll in rolls:
        before = roll.read()
        while before is not None:
            now = roll.read()
            if now is not None and now - before > roll.beat:
                yield now, roll.name
            before = now
