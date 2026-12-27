# Reads each note once and hears all the news before it looks again, but still looks through everything that is left.
notes = [needs(b) for b in range(BRIDGES)]
way = set()
left = list(range(BRIDGES))
total = crews()
started = heard = 0
def in_a_circle():
    b = left[0]
    passed = set()
    while b not in passed:
        passed.add(b)
        b = next(n for n in notes[b] if n not in way)
    return b
while is_open():
    later = []
    free = crews()
    for b in left:
        if free > 0 and all(n in way for n in notes[b]):
            build(b)
            free -= 1
            started += 1
        else:
            later.append(b)
    left = later
    b = next_done()
    if b is None:
        b = in_a_circle()
        ferry(b)
        heard -= 1
    way.add(b)
    heard += 1
    for _ in range(started - heard - (total - crews())):
        way.add(next_done())
        heard += 1
