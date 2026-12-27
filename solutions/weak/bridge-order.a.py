# Reads each note once, but looks through all of them after every piece of news. Finds the circles.
notes = [needs(b) for b in range(BRIDGES)]
done = set()
left = list(range(BRIDGES))
def in_a_circle():
    b = left[0]
    passed = set()
    while b not in passed:
        passed.add(b)
        b = next(n for n in notes[b] if n not in done)
    return b
while is_open():
    later = []
    for b in left:
        if all(n in done for n in notes[b]):
            if crews() == 0:
                done.add(next_done())
            build(b)
        else:
            later.append(b)
    left = later
    b = next_done()
    if b is None:
        b = in_a_circle()
        ferry(b)
    done.add(b)
