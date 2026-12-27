# best(n, free) with a cache that is thrown away after every note.
from functools import cache

@cache
def best(n, free):
    here = hut(n)
    without = sum(best(b, True) for b in here.below)
    if not free:
        return without
    return max(without, here.watch + sum(best(b, False) for b in here.below))

while is_open():
    wait()
    note = take()
    best.cache_clear()
    answer(note, best(0, True))
