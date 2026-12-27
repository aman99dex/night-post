# Keeps the names sorted and jumps to the part before the first worn letter.
from bisect import insort, bisect_left
cliff = []

def fits(name, beginning):
    if len(name) < len(beginning):
        return False
    for i in range(len(beginning)):
        if beginning[i] != "?" and beginning[i] != name[i]:
            return False
    return True

while is_open():
    wait()
    climber = take()
    insort(cliff, climber.name)
    ask = climber.looks_for
    start = ask.split("?")[0]
    lo = bisect_left(cliff, start)
    hi = bisect_left(cliff, start + "~")
    if start == ask:
        answer(climber, hi - lo)
    else:
        answer(climber, sum(1 for i in range(lo, hi) if fits(cliff[i], ask)))
