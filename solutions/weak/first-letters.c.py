# Writes down every question that a name could answer, with every mix of worn letters.
from collections import defaultdict
counts = defaultdict(int)
while is_open():
    wait()
    climber = take()
    ways = [""]
    for letter in climber.name[:8]:
        ways = [w + x for w in ways for x in (letter, "?")]
        for w in ways:
            counts[w] += 1
    answer(climber, counts[climber.looks_for])
