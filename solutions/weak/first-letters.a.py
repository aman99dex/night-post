# One pile of names for each first letter.
piles = {}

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
    piles.setdefault(climber.name[0], []).append(climber.name)
    first = climber.looks_for[0]
    look = [piles.get(first, [])] if first != "?" else piles.values()
    count = 0
    for pile in look:
        for name in pile:
            if fits(name, climber.looks_for):
                count += 1
    answer(climber, count)
