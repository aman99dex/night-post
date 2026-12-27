# Counts every beginning in a dict. With a worn letter it reads the whole cliff.
from collections import defaultdict
cliff = []
starts = defaultdict(int)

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
    cliff.append(climber.name)
    for i in range(1, len(climber.name) + 1):
        starts[climber.name[:i]] += 1
    ask = climber.looks_for
    if "?" in ask:
        answer(climber, sum(1 for name in cliff if fits(name, ask)))
    else:
        answer(climber, starts[ask])
