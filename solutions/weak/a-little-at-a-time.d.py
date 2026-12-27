# Lazy readers, but sorted() pulls everything out of them before Pim hears a word.
from itertools import chain
def late_in(roll):
    before = roll.read()
    while before is not None:
        now = roll.read()
        if now is not None and now - before > roll.beat:
            yield now, roll.name
        before = now
def late_beats(rolls):
    return iter(sorted(chain.from_iterable(late_in(roll) for roll in rolls)))
