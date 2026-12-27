# Every beginning in one dict. A worn letter tries the whole alphabet.
from collections import defaultdict
starts = defaultdict(int)
while is_open():
    wait()
    climber = take()
    for i in range(1, len(climber.name) + 1):
        starts[climber.name[:i]] += 1
    front = [""]
    for c in climber.looks_for:
        letters = "abcdefghijklmnopqrstuvwxyz" if c == "?" else c
        front = [f + x for f in front for x in letters if f + x in starts]
    answer(climber, sum(starts[f] for f in front))
