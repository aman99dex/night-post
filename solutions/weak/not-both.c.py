# remembers every answer, also after a note has changed it
from functools import cache
@cache
def best(n):
    here = hut(n)
    without = sum(best(b) for b in here.below)
    guarded = here.watch
    for b in here.below:
        for c in hut(b).below:
            guarded += best(c)
    return max(guarded, without)
while is_open():
    wait()
    note = take()
    answer(note, best(0))
